// index.js  (Node.js 18, API Gateway HTTP API v2 friendly)
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  DeleteCommand,
} = require("@aws-sdk/lib-dynamodb");
const { randomUUID } = require('crypto');


const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME;

/* ---------- helpers ---------- */

function cors(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "*",
      "Cache-Control": "no-store",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  };
}

function safeParseJSON(s) {
  if (!s || typeof s !== "string") return null;
  try { return JSON.parse(s); } catch { return null; }
}

function methodOf(event) {
  return (
    event.httpMethod ||
    (event.requestContext && event.requestContext.http && event.requestContext.http.method) ||
    "GET"
  );
}

function queryOf(event) {
  if (event.queryStringParameters) return event.queryStringParameters;
  if (event.rawQueryString) return Object.fromEntries(new URLSearchParams(event.rawQueryString));
  return {};
}

// --- normalization to keep icons from breaking on refresh ---
function normalizeType(t) {
  const key = String(t || "").trim().toLowerCase();
  if (key === "van") return "suv";     // legacy mapping if any old records exist
  if (key === "sedan") return "car";
  return ["car", "suv", "truck", "bus"].includes(key) ? key : "car";
}
function normalizeColor(c) {
  const key = String(c || "").trim().toLowerCase();
  return key || "gray";
}
function numOr(n, fallback) {
  const v = Number(n);
  return Number.isFinite(v) ? v : fallback;
}
function clamp(n, min, max) {
  const v = numOr(n, min);
  return Math.max(min, Math.min(max, v));
}

/* ---------- handler ---------- */

exports.handler = async (event) => {
  const method = methodOf(event);
  const qs = queryOf(event);
  const reqId =
    (event.requestContext && (event.requestContext.requestId || event.requestContext.awsRequestId)) ||
    undefined;

  // CORS preflight
  if (method === "OPTIONS") {
    return cors(200, "");
  }

  if (!TABLE_NAME) {
    console.error("TABLE_NAME env var missing", { reqId });
    return cors(500, { error: "Server misconfigured: TABLE_NAME missing" });
  }

  const body = typeof event.body === "string" ? safeParseJSON(event.body) : event.body;
  console.log("Method:", method, "TABLE_NAME:", TABLE_NAME, "reqId:", reqId);

  try {
    if (method === "GET") {
      const out = await ddb.send(new ScanCommand({ TableName: TABLE_NAME }));
      // Keep same response shape you already use: plain array
      return cors(200, out.Items || []);
    }

    if (method === "POST") {
       const payload = typeof event.body === "string" ? JSON.parse(event.body) : (event.body || {});
       const id = (payload.id && String(payload.id).trim()) || randomUUID();

      // normalize to keep frontend icons stable
      const item = {
        id,
        make: (body.make || "").trim(),
        model: (body.model || "").trim(),
        year: numOr(body.year, null),
        stock: (body.stock || "").trim(),
        color: normalizeColor(body.color),
        type: normalizeType(body.type),
        // your canvas is 1600x900; clamp to that range to avoid out-of-bounds
        x: clamp(body.x, 0, 1600),
        y: clamp(body.y, 0, 900),
        rotation: body.rotation || 0 
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return cors(200, { message: "Car saved", item });
    }

    if (method === "DELETE") {
      const id = (qs && qs.id) || (body && body.id);
      if (!id) return cors(400, { error: "Missing id" });

      await ddb.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { id: String(id) } }));
      return cors(200, { message: `Car ${id} deleted` });
    }

    return cors(405, { error: "Method Not Allowed" });
  } catch (err) {
    console.error("Lambda error", { reqId, msg: err && err.message, stack: err && err.stack });
    return cors(500, { error: "Internal Server Error", details: err.message });
  }
};

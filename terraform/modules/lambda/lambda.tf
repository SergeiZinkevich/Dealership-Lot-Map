# modules/lambda/main.tf
resource "aws_lambda_function" "car_handler" {
  function_name = var.function_name
  role          = var.lambda_role_arn
  handler       = "index.handler"
  runtime       = "nodejs18.x"
  timeout       = 10
  filename      = var.lambda_package

  environment {
    variables = {
      TABLE_NAME = var.dynamodb_table_name
    }
  }

  source_code_hash = filebase64sha256(var.lambda_package)
}

output "lambda_function_name" {
  value = aws_lambda_function.car_handler.function_name
}  

output "lambda_function_arn" {
  value = aws_lambda_function.car_handler.arn
}

# modules/lambda/variables.tf
variable "function_name" {
  description = "Name of the Lambda function"
  type        = string
}

variable "lambda_role_arn" {
  description = "IAM role ARN for Lambda execution"
  type        = string
}

variable "lambda_package" {
  description = "Path to the zipped Lambda deployment package"
  type        = string
}

variable "dynamodb_table_name" {
  description = "Name of the DynamoDB table to access"
  type        = string
}


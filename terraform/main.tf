# main.tf
provider "aws" {
  region = "us-east-1"
}

module "s3" {
  source      = "./modules/s3"
  bucket_name  = var.bucket_name
}

module "dynamodb" {
  source      = "./modules/dynamodb"
  table_name  = var.dynamodb_table_name
}

module "iam" {
  source              = "./modules/iam"
  lambda_name_prefix  = "car-handler"
  dynamodb_table_arn  = module.dynamodb.table_arn
}

module "lambda" {
  source              = "./modules/lambda"
  function_name       = var.lambda_function_name
  lambda_role_arn     = module.iam.lambda_role_arn
  lambda_package      = var.lambda_package
  dynamodb_table_name = module.dynamodb.table_name
}

module "api" {
  source                = "./modules/api-gateway"
  api_name              = var.api_name
  lambda_function_name  = module.lambda.lambda_function_name
  lambda_function_arn   = module.lambda.lambda_function_arn
}

output "api_url" {
  value = module.api.api_url
}

# variables.tf
variable "bucket_name" {
  description = "The name of the S3 bucket to host frontend"
  type        = string
}

variable "dynamodb_table_name" {
  description = "Name of the DynamoDB table to store car info"
  type        = string
}

variable "lambda_function_name" {
  description = "Name for the Lambda function"
  type        = string
}

variable "lambda_package" {
  description = "Path to zipped Lambda code"
  type        = string
}

variable "api_name" {
  description = "Name of the API Gateway"
  type        = string
}

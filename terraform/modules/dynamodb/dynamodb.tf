resource "aws_dynamodb_table" "cars" {
  name         = var.table_name
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  tags = {
    Name = var.table_name
  }
}
variable "table_name" {
  description = "The name of the DynamoDB table"
  type        = string
}
output "table_name" {
  value = aws_dynamodb_table.cars.name
}

output "table_arn" {
  value = aws_dynamodb_table.cars.arn
}

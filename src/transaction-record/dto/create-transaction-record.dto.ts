// src/transactions/dto/create-transaction.dto.ts
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString
} from 'class-validator'
import { Type } from 'class-transformer'
import { TransactionNature } from '../../common/enums/nature.enum'

export class CreateTransactionDto {
  @IsDate()
  @Type(() => Date)
  due_date: Date

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  actual_due_date?: Date | null

  @IsDate()
  @Type(() => Date)
  creation_date: Date

  @IsDate()
  @Type(() => Date)
  reference_date: Date

  @IsNumber()
  value: number

  @IsNumber()
  transaction_type_id: number

  @IsString()
  abbreviated_description: string

  @IsBoolean()
  is_credit: boolean

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  start_date?: Date | null

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  end_date?: Date | null

  @IsEnum(TransactionNature)
  nature: TransactionNature

  @IsNumber()
  movement_id: string

  @IsBoolean()
  is_delayed: boolean
}

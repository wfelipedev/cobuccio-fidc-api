import { IsOptional, IsDateString } from 'class-validator'

export class ProcessarTransacoesDto {
  @IsOptional()
  @IsDateString()
  dataInicio?: string
}

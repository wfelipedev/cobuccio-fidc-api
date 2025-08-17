/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  Get,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { TransactionsService } from '../transaction-record.service'
import { CCB } from '../utils/types'

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Post('/load-process')
  @UseInterceptors(FileInterceptor('file'))
  async inserir(
    @UploadedFile() file: any
  ): Promise<{ message: string; ccbsGenerated: number; ccbs: CCB[] }> {
    return this.service.loadAndProcessTransactions(file)
  }

  @Get('/ccbs')
  async fetchOnlyCcbs(): Promise<any> {
    return this.service.fetchOnlyCcbs()
  }
}

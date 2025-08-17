import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { TransactionsController } from './controller/transaction-record.controller'
import { TransactionsService } from './transaction-record.service'
import { TransactionRecordRepository } from './repository/transaction-record.repository'
import { TransactionEntiy } from './entity/transaction.entity'
import { CcbEntity } from './entity/ccb.entity'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TransactionEntiy,
      TransactionRecordRepository,
      CcbEntity,
    ]),
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
})
export class TransactionsModule {}

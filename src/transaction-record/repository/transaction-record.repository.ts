/* eslint-disable @typescript-eslint/no-explicit-any */
import { EntityRepository, Repository } from 'typeorm'
import { TransactionEntiy } from '../entity/transaction.entity'
import { CreateTransactionDto } from '../dto/create-transaction-record.dto'

@EntityRepository(TransactionEntiy)
export class TransactionRecordRepository extends Repository<TransactionEntiy> {
  async createTransaction(
    dto: CreateTransactionDto
  ): Promise<TransactionEntiy> {
    const ent = this.create()
    Object.assign(ent, dto)
    return this.save(ent)
  }
}

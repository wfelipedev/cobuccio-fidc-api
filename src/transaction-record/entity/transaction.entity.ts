import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm'
import { TransactionNature } from '../../common/enums/nature.enum'

@Entity('transactions')
export class TransactionEntiy {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'date' })
  due_date: Date

  @Column({ type: 'date', nullable: true })
  actual_due_date: Date

  @Column({ type: 'date' })
  creation_date: Date

  @Column({ type: 'date' })
  reference_date: Date

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  value: number

  @Column({ type: 'int' })
  transaction_type_id: number

  @Column({ type: 'text', nullable: true })
  abbreviated_description: string

  @Column({ type: 'boolean' })
  is_credit: boolean

  @Column({ type: 'date', nullable: true })
  start_date: Date

  @Column({ type: 'date', nullable: true })
  end_date: Date

  @Column({
    type: 'enum',
    enum: TransactionNature,
    default: TransactionNature.BRASILCARD,
  })
  nature: TransactionNature

  @Column({ type: 'boolean', default: false })
  is_delayed: boolean

  @Column({ nullable: true })
  movement_id: string
}

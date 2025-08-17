import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm'

@Entity('ccbs')
export class CcbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ nullable: true })
  ccb_id: string | null

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  valor_fundo: number

  @Column({ type: 'date' })
  data_cedencia: Date

  @Column({ type: 'text', nullable: true })
  detalhes: string | null
}

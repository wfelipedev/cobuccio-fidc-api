import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm'

export class CreateTables1723651200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'transactions',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'uuid',
          },
          {
            name: 'due_date',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'actual_due_date',
            type: 'date',
            isNullable: true,
          },
          {
            name: 'creation_date',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'reference_date',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'value',
            type: 'numeric',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'transaction_type_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'abbreviated_description',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'is_credit',
            type: 'boolean',
            isNullable: false,
          },
          {
            name: 'start_date',
            type: 'date',
            isNullable: true,
          },
          {
            name: 'end_date',
            type: 'date',
            isNullable: true,
          },
          {
            name: 'nature',
            type: 'enum',
            enum: ['brasilcard', 'fundo'],
            enumName: 'transactions_nature_enum',
            default: '\'brasilcard\'',
          },
          {
            name: 'is_delayed',
            type: 'boolean',
            default: false,
          },
          {
            name: 'movement_id',
            type: 'bigint',
            isNullable: true,
          },
        ],
      }),
      true
    )

    await queryRunner.createIndex(
      'transactions',
      new TableIndex({
        name: 'idx_due_date',
        columnNames: ['due_date'],
      })
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('transactions', 'idx_due_date')
    await queryRunner.dropTable('transactions')
  }
}

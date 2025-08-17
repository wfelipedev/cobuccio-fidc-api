import { MigrationInterface, QueryRunner, Table } from 'typeorm'

export class CreateCcbsTable1755368550305 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'ccbs',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'uuid',
          },
          {
            name: 'ccb_id',
            type: 'uuid',
            isNullable: true,
          },
          {
            name: 'valor_fundo',
            type: 'numeric',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'data_cedencia',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'detalhes',
            type: 'text',
            isNullable: true,
          },
        ],
      }),
      true
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('ccbs')
  }
}

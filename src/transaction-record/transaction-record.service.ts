/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpException, HttpStatus, Injectable } from '@nestjs/common'
import * as XLSX from 'xlsx'
import { TransactionNature } from '../common/enums/nature.enum'
import { TransactionRecordRepository } from './repository/transaction-record.repository'
import { CreateTransactionDto } from './dto/create-transaction-record.dto'
import { CcbEntity } from './entity/ccb.entity'
import { Connection, IsNull, Not } from 'typeorm'
import { TransactionEntiy } from './entity/transaction.entity'
import { v4 as uuidv4 } from 'uuid'

const BRASILCARD_CODES = new Set<number>([
  4, 5, 1613, 142, 790, 98, 9923, 9931, 22138, 24437, 24444, 24479, 441, 461,
  9926, 30110, 30118, 22198, 2102, 2110, 22150, 24317, 104, 431, 731, 1629, 84,
  22140,
])

type CCB = {
  ccbId?: string
  createdAt: Date | null
  saldo: number
  liquidada: boolean
  originalActual: Date | null
  principal: number
}

type BrasilCardOpen = {
  dueDate: Date | null
  actualDue: Date | null
  saldo: number
  cedida?: boolean
}

type OutputLine = {
  due_date: Date | null
  amount: number
  date: Date | null
  description: string
  ccb: string | null
  tipo: string
}

@Injectable()
export class TransactionsService {
  constructor(
    private readonly transacoesRepository: TransactionRecordRepository,
    private readonly connection: Connection
  ) {}

  private toBoolean(v: any): boolean {
    return v === true || v === 'true' || v === 1 || v === '1'
  }

  private isBrasilcard(transaction: TransactionEntiy): boolean {
    return BRASILCARD_CODES.has(Number(transaction.transaction_type_id))
  }

  private parseExcelDate(val: any): Date | null {
    if (val === null || val === undefined || val === '') return null
    if (val instanceof Date && !isNaN(val.getTime())) return this.stripTime(val)
    if (typeof val === 'number') {
      const millis = (val - 25569) * 86400 * 1000
      const date = new Date(millis)
      return this.stripTime(date)
    }
    if (typeof val === 'string' && /^\d+$/.test(val))
      return this.parseExcelDate(Number(val))
    const parsed = new Date(val)
    if (!isNaN(parsed.getTime())) return this.stripTime(parsed)
    return null
  }

  private stripTime(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  }

  private ensureDateOrNull(d: any): Date | null {
    if (!d) return null
    if (d instanceof Date && !isNaN(d.getTime())) return this.stripTime(d)
    const parsed = new Date(d)
    if (!isNaN(parsed.getTime())) return this.stripTime(parsed)
    return null
  }

  private keyForDate(d: Date | null): string {
    if (!d) return 'null'
    return d.toISOString().split('T')[0]
  }

  async loadAndProcessTransactions(
    file: any
  ): Promise<{ message: string; ccbsGenerated: number; ccbs: CCB[] }> {
    try {
      const workbook = XLSX.read(file.buffer, { type: 'buffer' })
      const sheetName = workbook.SheetNames[0]
      const sheet = workbook.Sheets[sheetName]
      const rows: any[] = XLSX.utils.sheet_to_json(sheet)

      const dtos: CreateTransactionDto[] = rows.map(r => {
        const due_date = this.parseExcelDate(r.due_date ?? r.dueDate)
        const actual_due_date = this.parseExcelDate(
          r.actual_due_date ?? r.actualDueDate ?? r.actual_due
        )
        const creation_date = this.parseExcelDate(
          r.creation_date ?? r.creationDate
        )
        const reference_date = this.parseExcelDate(
          r.reference_date ?? r.referenceDate
        )
        const start_date = this.parseExcelDate(r.start_date ?? r.startDate)
        const end_date = this.parseExcelDate(
          r.end_date ?? r.enddate ?? r.endDate
        )
        const ttId =
          r.transaction_type_id !== undefined && r.transaction_type_id !== null
            ? Number(r.transaction_type_id)
            : undefined
        const isCredit = this.toBoolean(r.is_credit ?? r.isCredit)
        const rawAmount = r.amount ?? r.value ?? r.valor
        const value = Math.abs(Number(rawAmount) || 0)
        return {
          due_date,
          actual_due_date,
          creation_date,
          reference_date,
          value,
          transaction_type_id: ttId,
          abbreviated_description:
            r.abbreviated_description ?? r.abbreviatedDescription ?? null,
          is_credit: isCredit,
          start_date,
          end_date,
          nature:
            !isCredit && ttId != null && BRASILCARD_CODES.has(Number(ttId))
              ? TransactionNature.BRASILCARD
              : TransactionNature.FUNDO,
          movement_id:
            r.movement_id != null
              ? String(r.movement_id)
              : ttId != null
              ? String(ttId)
              : undefined,
          is_delayed: false,
        } as CreateTransactionDto
      })
      const entities = dtos.map(dto => this.transacoesRepository.create(dto))
      await this.transacoesRepository.save(entities)

      const procTransactions = await this.processTransactions()

      return {
        message: 'Transactions saved and processed successfully.',
        ccbsGenerated: procTransactions.ccbsGenerated,
        ccbs: procTransactions.ccbs,
      }
    } catch (error) {
      console.error('Error in loadAndProcessTransactions:', error)
      throw new HttpException(
        'Internal error while attempting to save uploaded transactions.',
        HttpStatus.INTERNAL_SERVER_ERROR
      )
    }
  }

  async processTransactions(): Promise<{
    ccbsGenerated: number
    ccbs: CCB[]
  }> {
    const queryRunner = this.connection.createQueryRunner()
    await queryRunner.connect()
    await queryRunner.startTransaction()
    try {
      const referenceDays = await this.fetchReferenceDays(queryRunner)
      const ccbs: CCB[] = []
      const openBrasilcards = new Map<string, BrasilCardOpen>()
      let aMaior = 0
      const output: OutputLine[] = []
      for (const dayKey of referenceDays) {
        const day = dayKey === 'null' ? null : new Date(dayKey)
        for (const [k, b] of openBrasilcards.entries()) {
          if (
            b.actualDue &&
            day &&
            day.getTime() > b.actualDue.getTime() &&
            b.saldo > 0 &&
            !b.cedida
          ) {
            const newCcbId = uuidv4()
            const newCcb: CCB = {
              ccbId: newCcbId,
              createdAt: day,
              saldo: b.saldo,
              liquidada: false,
              originalActual: b.actualDue,
              principal: b.saldo,
            }
            ccbs.push(newCcb)
            output.push({
              due_date: b.dueDate,
              amount: -b.saldo,
              date: day,
              description: 'CCB',
              ccb: null,
              tipo: 'Brasil Card',
            })
            output.push({
              due_date: b.dueDate,
              amount: b.saldo,
              date: day,
              description: 'CCB',
              ccb: newCcbId,
              tipo: 'Fundo',
            })
            b.cedida = true
            b.saldo = 0
            openBrasilcards.set(k, b)
          }
        }
        const transactions = await this.loadTransactionsForDay(
          queryRunner,
          dayKey
        )
        for (const transaction of transactions) {
          const transactionRef = this.ensureDateOrNull(
            transaction.reference_date
          )
          const transactionDue = this.ensureDateOrNull(transaction.due_date)
          const transactionStart = this.ensureDateOrNull(transaction.start_date)
          const transactionEnd = this.ensureDateOrNull(transaction.end_date)
          const amount = Number(transaction.value) || 0
          if (transaction.is_credit) {
            let remaining = amount
            ccbs.sort(
              (a, b) =>
                (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
            )
            for (const ccb of ccbs) {
              if (remaining <= 0) break
              if (ccb.saldo > 0) {
                const take = Math.min(remaining, ccb.saldo)
                ccb.saldo -= take
                remaining -= take
                output.push({
                  due_date: transactionDue,
                  amount: -take,
                  date: transactionRef,
                  description: `A${transaction.transaction_type_id}Pag fatura cartão de crédito`,
                  ccb: ccb.ccbId,
                  tipo: 'Fundo',
                })
                if (ccb.saldo <= 0 && ccb.originalActual && transactionRef) {
                  if (
                    transactionRef.getTime() <= ccb.originalActual.getTime()
                  ) {
                    ccb.liquidada = true
                  }
                }
              }
            }
            const tStart = transactionStart ?? new Date(0)
            const tEnd = transactionEnd ?? new Date(8640000000000000)
            const eligibleBrasilcards = Array.from(openBrasilcards.values())
              .filter(b => {
                if (b.cedida) return false
                if (!b.dueDate) return false
                if (isNaN(tStart.getTime()) || isNaN(tEnd.getTime()))
                  return false
                return (
                  b.dueDate.getTime() >= tStart.getTime() &&
                  b.dueDate.getTime() <= tEnd.getTime()
                )
              })
              .sort(
                (a, b) =>
                  (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0)
              )
            for (const b of eligibleBrasilcards) {
              if (remaining <= 0) break
              if (b.saldo > 0) {
                const take = Math.min(remaining, b.saldo)
                b.saldo -= take
                remaining -= take
                output.push({
                  due_date: b.dueDate,
                  amount: -take,
                  date: transactionRef,
                  description: `A${transaction.transaction_type_id}Pag fatura cartão de crédito`,
                  ccb: null,
                  tipo: 'Brasil Card',
                })
              }
            }
            aMaior += remaining
          } else {
            let remaining = amount
            if (aMaior > 0) {
              const take = Math.min(aMaior, remaining)
              aMaior -= take
              remaining -= take
              output.push({
                due_date: transactionDue,
                amount: -take,
                date: transactionRef,
                description: 'Pag a maior',
                ccb: null,
                tipo: this.isBrasilcard(transaction) ? 'Brasil Card' : 'Fundo',
              })
            }
            if (remaining <= 0) continue
            const desc = `C${transaction.transaction_type_id} - ${transaction.abbreviated_description}`
            if (this.isBrasilcard(transaction)) {
              const key = this.keyForDate(transactionDue)
              let b = openBrasilcards.get(key)
              if (!b) {
                b = {
                  dueDate: transactionDue,
                  actualDue: this.ensureDateOrNull(transaction.actual_due_date),
                  saldo: 0,
                  cedida: false,
                }
                openBrasilcards.set(key, b)
              }
              b.saldo += remaining
              openBrasilcards.set(key, b)
              output.push({
                due_date: transactionDue,
                amount: remaining,
                date: transactionRef,
                description: desc,
                ccb: null,
                tipo: 'Brasil Card',
              })
            } else {
              const distLines = await this.distributeFundo(
                remaining,
                transactionDue,
                transactionRef,
                desc,
                ccbs
              )
              output.push(...distLines)
            }
          }
        }
      }
      const finalDay = new Date()
      for (const [k, b] of openBrasilcards.entries()) {
        if (
          b.actualDue &&
          finalDay.getTime() > b.actualDue.getTime() &&
          b.saldo > 0 &&
          !b.cedida
        ) {
          const newCcbId = uuidv4()
          const newCcb: CCB = {
            ccbId: newCcbId,
            createdAt: finalDay,
            saldo: b.saldo,
            liquidada: false,
            originalActual: b.actualDue,
            principal: b.saldo,
          }
          ccbs.push(newCcb)
          output.push({
            due_date: b.dueDate,
            amount: -b.saldo,
            date: finalDay,
            description: 'CCB',
            ccb: null,
            tipo: 'Brasil Card',
          })
          output.push({
            due_date: b.dueDate,
            amount: b.saldo,
            date: finalDay,
            description: 'CCB',
            ccb: newCcbId,
            tipo: 'Fundo',
          })
          b.cedida = true
          b.saldo = 0
          openBrasilcards.set(k, b)
        }
      }
      const linesToInsert = output
      const beforeCount = await queryRunner.manager
        .getRepository(CcbEntity)
        .count()
      // Passando `true` diretamente (assumimos ccb_id nullable)
      await this.insertOutputLines(queryRunner, linesToInsert)
      const afterCount = await queryRunner.manager
        .getRepository(CcbEntity)
        .count()
      const insertedRows = afterCount - beforeCount
      const insertedMatchesOutput = insertedRows === linesToInsert.length
      if (!insertedMatchesOutput) {
        await queryRunner.rollbackTransaction()
        throw new HttpException(
          `Persistence failure: generated ${linesToInsert.length} output lines but inserted ${insertedRows}. Transaction rolled back.`,
          HttpStatus.INTERNAL_SERVER_ERROR
        )
      }
      await queryRunner.commitTransaction()
      return {
        ccbsGenerated: ccbs.length,
        ccbs,
      }
    } catch (err) {
      await queryRunner.rollbackTransaction()
      console.error('Error in processTransactions:', err)
      throw new HttpException(
        'Error processing transactions.',
        HttpStatus.INTERNAL_SERVER_ERROR
      )
    } finally {
      await queryRunner.release()
    }
  }

  private async fetchReferenceDays(
    queryRunner: any
  ): Promise<(string | 'null')[]> {
    const rawDays: { reference_date: Date | string | null }[] =
      await queryRunner.manager
        .getRepository(TransactionEntiy)
        .createQueryBuilder('t')
        .select('DISTINCT DATE(t.reference_date)', 'reference_date')
        .orderBy('reference_date', 'ASC')
        .getRawMany()

    return rawDays.map(r => {
      const rd = r.reference_date
      if (!rd) return 'null'
      // rd pode ser Date ou string dependendo do driver; normalize
      const date = rd instanceof Date ? rd : new Date(String(rd))
      if (isNaN(date.getTime())) return 'null'
      return date.toISOString().split('T')[0]
    })
  }

  private async loadTransactionsForDay(queryRunner: any, dayKey: string) {
    if (dayKey === 'null') {
      return await queryRunner.manager
        .getRepository(TransactionEntiy)
        .createQueryBuilder('t')
        .where('t.reference_date IS NULL')
        .orderBy('t.creation_date', 'ASC')
        .getMany()
    } else {
      const start = new Date(`${dayKey}T00:00:00.000Z`)
      const end = new Date(start)
      end.setUTCDate(end.getUTCDate() + 1)
      return await queryRunner.manager
        .getRepository(TransactionEntiy)
        .createQueryBuilder('t')
        .where('t.reference_date >= :start AND t.reference_date < :end', {
          start: start.toISOString(),
          end: end.toISOString(),
        })
        .orderBy('t.creation_date', 'ASC')
        .getMany()
    }
  }

  private async insertOutputLines(
    queryRunner: any,
    lines: OutputLine[]
  ): Promise<void> {
    if (!lines.length) return
    const chunkSize = 1000
    for (let i = 0; i < lines.length; i += chunkSize) {
      const chunk = lines.slice(i, i + chunkSize)
      const insertValues = chunk.map(o => {
        return {
          ccb_id: o.ccb,
          valor_fundo: o.amount,
          data_cedencia: o.date ?? new Date(),
          detalhes: `${uuidv4()} | ${o.description} | tipo:${o.tipo} | due:${
            o.due_date ? o.due_date.toISOString().split('T')[0] : 'N/A'
          }`,
        }
      })
      await queryRunner.manager
        .createQueryBuilder()
        .insert()
        .into(CcbEntity)
        .values(insertValues)
        .execute()
    }
  }

  private async distributeFundo(
    value: number,
    due: Date | null,
    date: Date | null,
    desc: string,
    ccbs: CCB[]
  ): Promise<OutputLine[]> {
    const out: OutputLine[] = []
    const nonLiqCcbs = ccbs.filter(c => !c.liquidada)
    if (nonLiqCcbs.length === 0) {
      const newCcbId = uuidv4()
      const newCcb: CCB = {
        ccbId: newCcbId,
        createdAt: date ?? new Date(),
        saldo: value,
        liquidada: false,
        originalActual: null,
        principal: value,
      }
      ccbs.push(newCcb)
      out.push({
        due_date: due,
        amount: value,
        date,
        description: desc,
        ccb: newCcbId,
        tipo: 'Fundo',
      })
    } else {
      let totalBase = nonLiqCcbs.reduce(
        (s, c) => s + (c.saldo > 0 ? c.saldo : c.principal),
        0
      )
      if (totalBase <= 0)
        totalBase = nonLiqCcbs.reduce((s, c) => s + c.principal, 0)

      // Calcule roundedTotal apenas uma vez e use remainingCents inicializado a partir dele.
      const roundedTotal = Math.round(value * 100)
      let remainingCents = roundedTotal

      const allocations: { ccb: CCB; cents: number }[] = []
      nonLiqCcbs.sort(
        (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
      )
      for (let i = 0; i < nonLiqCcbs.length; i++) {
        const c = nonLiqCcbs[i]
        const base = c.saldo > 0 ? c.saldo : c.principal
        const part =
          i === nonLiqCcbs.length - 1
            ? remainingCents
            : Math.round((base / totalBase) * roundedTotal)
        allocations.push({ ccb: c, cents: part })
        remainingCents -= part
      }
      for (const alloc of allocations) {
        const amount = alloc.cents / 100
        alloc.ccb.saldo += amount
        out.push({
          due_date: due,
          amount: amount,
          date,
          description: desc,
          ccb: alloc.ccb.ccbId,
          tipo: 'Fundo',
        })
      }
    }
    return out
  }

  async fetchOnlyCcbs(): Promise<CCB[]> {
    const repo = this.connection.getRepository(CcbEntity)
    const rows = await repo.find({
      where: {
        ccb_id: Not(IsNull()),
      },
      order: {
        data_cedencia: 'ASC',
      },
    })

    const map = new Map<
      string,
      {
        principal: number
        payments: number
        createdAt: Date | null
        due?: Date | null
      }
    >()
    for (const r of rows) {
      const id = String(r.ccb_id)
      const valor = Number(r.valor_fundo) || 0
      const existing = map.get(id) ?? {
        principal: 0,
        payments: 0,
        createdAt: null,
        due: null,
      }
      if (
        existing.createdAt === null ||
        (r.data_cedencia && new Date(r.data_cedencia) < existing.createdAt)
      ) {
        existing.createdAt = r.data_cedencia
          ? new Date(r.data_cedencia)
          : existing.createdAt
      }
      if (valor > 0) existing.principal += valor
      else existing.payments += valor
      if (!existing.due && typeof r.detalhes === 'string') {
        const m = r.detalhes.match(/due:(\d{4}-\d{2}-\d{2})/)
        if (m) existing.due = new Date(m[1] + 'T00:00:00.000Z')
      }
      map.set(id, existing)
    }
    const ccbs: CCB[] = []
    for (const [ccbId, v] of map.entries()) {
      const principal = Number(Number(v.principal).toFixed(2))
      const payments = Number(Number(v.payments).toFixed(2))
      const saldo = Number((principal + payments).toFixed(2))
      ccbs.push({
        ccbId,
        createdAt: v.createdAt,
        saldo,
        liquidada: saldo <= 0,
        originalActual: v.due ?? null,
        principal,
      })
    }
    ccbs.sort(
      (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
    )
    return ccbs
  }
}

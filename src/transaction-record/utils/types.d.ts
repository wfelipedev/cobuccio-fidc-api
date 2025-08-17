export type CCB = {
  ccbId?: string
  createdAt: Date | null
  saldo: number
  liquidada: boolean
  originalActual: Date | null
  principal: number
}

export type BrasilCardOpen = {
  dueDate: Date | null
  actualDue: Date | null
  saldo: number
  cedida?: boolean
}

export type OutputLine = {
  due_date: Date | null
  amount: number
  date: Date | null
  description: string
  ccb: string | null
  tipo: string
}

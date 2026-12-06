import { useEffect, useState } from 'react'

export type Category =
  | 'Food'
  | 'Transport'
  | 'Data/Bills'
  | 'Entertainment'
  | 'Other'

export type CategoryFilter = 'All' | Category

export interface BudgetSlot {
  id: string
  name: string
  limit: number
}

export interface Transaction {
  id: string
  title: string
  amount: number
  category: Category
  date: string
  budgetId: string
}

export interface NewTransaction {
  title: string
  amount: number | string
  category: Category
  date?: string
}

interface BudgetData {
  budgets: BudgetSlot[]
  activeBudgetId: string
  transactions: Transaction[]
}

interface StoredTransaction {
  id: string
  title: string
  amount: number
  category: Category
  date?: unknown
  budgetId?: unknown
}

const BUDGETS_STORAGE_KEY = 'smart-spend-budgets'
const ACTIVE_BUDGET_STORAGE_KEY = 'smart-spend-active-budget-id'
const LEGACY_BUDGET_STORAGE_KEY = 'smart-spend-budget-limit'
const TRANSACTIONS_STORAGE_KEY = 'smart-spend-transactions'
const DEFAULT_BUDGET_LIMIT = 1000
const DEFAULT_BUDGET_ID = 'default-slot'
const CATEGORIES: readonly Category[] = [
  'Food',
  'Transport',
  'Data/Bills',
  'Entertainment',
  'Other',
]

function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && CATEGORIES.includes(value as Category)
}

function getLocalDate(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

function normalizeStoredDate(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    return getLocalDate()
  }
  if (isDateOnly(value)) {
    return value
  }

  const parsedDate = new Date(value)
  return Number.isNaN(parsedDate.getTime()) ? getLocalDate() : getLocalDate(parsedDate)
}

function readStoredValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch (error) {
    console.error(`Unable to read ${key} from localStorage.`, error)
    return null
  }
}

function parseJson(value: string | null): unknown {
  if (value === null || value.trim() === '') {
    return null
  }

  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

function isBudgetSlot(value: unknown): value is BudgetSlot {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    typeof candidate.limit === 'number' &&
    Number.isFinite(candidate.limit) &&
    candidate.limit >= 0
  )
}

function isTransaction(value: unknown): value is StoredTransaction {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.amount === 'number' &&
    Number.isFinite(candidate.amount) &&
    candidate.amount > 0 &&
    isCategory(candidate.category) &&
    (candidate.date === undefined ||
      candidate.date === null ||
      candidate.date === '' ||
      (typeof candidate.date === 'string' && !Number.isNaN(Date.parse(candidate.date))))
  )
}

function readInitialData(): BudgetData {
  const storedBudgetsValue = readStoredValue(BUDGETS_STORAGE_KEY)
  const parsedBudgets = parseJson(storedBudgetsValue)
  const hasStoredBudgets = storedBudgetsValue !== null
  let budgets: BudgetSlot[]

  if (Array.isArray(parsedBudgets)) {
    budgets = parsedBudgets.filter(isBudgetSlot)
  } else {
    budgets = []
  }

  if (!hasStoredBudgets || budgets.length === 0) {
    const legacyBudgetValue = readStoredValue(LEGACY_BUDGET_STORAGE_KEY)
    const legacyTransactionsValue = readStoredValue(TRANSACTIONS_STORAGE_KEY)
    const legacyBudgetParsed = parseJson(legacyBudgetValue)
    const legacyLimit = Number(legacyBudgetParsed)
    const hasLegacyData =
      legacyBudgetValue !== null || legacyTransactionsValue !== null

    budgets = [{
      id: DEFAULT_BUDGET_ID,
      name: 'Main Budget',
      limit: hasLegacyData
        ? Number.isFinite(legacyLimit) && legacyLimit >= 0
          ? legacyLimit
          : 0
        : DEFAULT_BUDGET_LIMIT,
    }]
  }

  const activeBudgetValue = readStoredValue(ACTIVE_BUDGET_STORAGE_KEY)
  const parsedActiveBudgetId = parseJson(activeBudgetValue)
  const activeBudgetId =
    typeof parsedActiveBudgetId === 'string' &&
    budgets.some((budget) => budget.id === parsedActiveBudgetId)
      ? parsedActiveBudgetId
      : budgets[0].id
  const transactionsValue = readStoredValue(TRANSACTIONS_STORAGE_KEY)
  const parsedTransactions = parseJson(transactionsValue)
  const transactions: Transaction[] = Array.isArray(parsedTransactions)
    ? parsedTransactions.filter(isTransaction).map((transaction) => ({
        ...transaction,
      date: normalizeStoredDate(transaction.date),
        budgetId:
          typeof transaction.budgetId === 'string' && transaction.budgetId.length > 0
            ? transaction.budgetId
            : budgets[0].id,
      }))
    : []

  return { budgets, activeBudgetId, transactions }
}

function writeStoredValue(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch (error) {
    console.error(`Unable to save ${key} to localStorage.`, error)
    return false
  }
}

function isBackupTransaction(
  value: unknown,
): value is StoredTransaction & { budgetId: string } {
  return (
    isTransaction(value) &&
    typeof value.budgetId === 'string' &&
    value.budgetId.length > 0 &&
    (value.date === undefined ||
      (typeof value.date === 'string' && isDateOnly(value.date)))
  )
}

function escapeCsvField(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function useBudget() {
  const [data, setData] = useState<BudgetData>(readInitialData)
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All')
  const [selectedMonthState, setSelectedMonthState] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const { budgets, activeBudgetId, transactions } = data
  const activeBudget =
    budgets.find((budget) => budget.id === activeBudgetId) ?? budgets[0]
  const slotTransactions = transactions.filter(
    (transaction) => transaction.budgetId === activeBudget.id,
  )
  const totalSpent = slotTransactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  )
  const remaining = activeBudget.limit - totalSpent
  const percentUsed =
    activeBudget.limit > 0 ? (totalSpent / activeBudget.limit) * 100 : 0
  const availableMonths = Array.from(
    new Set(slotTransactions.map((transaction) => transaction.date.slice(0, 7))),
  ).sort((firstMonth, secondMonth) => secondMonth.localeCompare(firstMonth))
  const selectedMonth = selectedMonthState
  const filteredTransactions = slotTransactions.filter((transaction) => {
    const matchesCategory =
      selectedCategory === 'All' || transaction.category === selectedCategory
    const matchesMonth =
      selectedMonth === 'All' || transaction.date.startsWith(selectedMonth)
    const matchesSearch = transaction.title
      .toLocaleLowerCase()
      .includes(searchQuery.trim().toLocaleLowerCase())

    return matchesCategory && matchesMonth && matchesSearch
  })
  const categoryTotals = slotTransactions.reduce<Record<Category, number>>(
    (totals, transaction) => {
      totals[transaction.category] += transaction.amount
      return totals
    },
    {
      Food: 0,
      Transport: 0,
      'Data/Bills': 0,
      Entertainment: 0,
      Other: 0,
    },
  )

  useEffect(() => {
    writeStoredValue(BUDGETS_STORAGE_KEY, JSON.stringify(budgets))
  }, [budgets])

  useEffect(() => {
    writeStoredValue(ACTIVE_BUDGET_STORAGE_KEY, JSON.stringify(activeBudgetId))
  }, [activeBudgetId])

  useEffect(() => {
    writeStoredValue(TRANSACTIONS_STORAGE_KEY, JSON.stringify(transactions))
  }, [transactions])

  function setActiveBudgetId(id: string): void {
    if (id === activeBudgetId || !budgets.some((budget) => budget.id === id)) {
      return
    }

    setData((currentData) => ({ ...currentData, activeBudgetId: id }))
    setSelectedCategory('All')
    setSelectedMonthState('All')
    setSearchQuery('')
  }

  function setSelectedMonth(month: string): void {
    if (month === 'All' || availableMonths.includes(month)) {
      setSelectedMonthState(month)
    }
  }

  function createBudgetSlot(name: string, limit: number): boolean {
    const normalizedName = name.trim()
    if (normalizedName.length === 0 || !Number.isFinite(limit) || limit < 0) {
      return false
    }

    const budget: BudgetSlot = {
      id: createId(),
      name: normalizedName,
      limit,
    }
    setData((currentData) => ({
      ...currentData,
      budgets: [...currentData.budgets, budget],
      activeBudgetId: budget.id,
    }))
    setSelectedCategory('All')
    setSelectedMonthState('All')
    setSearchQuery('')
    return true
  }

  function renameBudgetSlot(id: string, newName: string): boolean {
    const normalizedName = newName.trim()
    if (normalizedName.length === 0 || !budgets.some((budget) => budget.id === id)) {
      return false
    }

    setData((currentData) => ({
      ...currentData,
      budgets: currentData.budgets.map((budget) =>
        budget.id === id ? { ...budget, name: normalizedName } : budget,
      ),
    }))
    return true
  }

  function deleteBudgetSlot(id: string): boolean {
    if (budgets.length <= 1 || !budgets.some((budget) => budget.id === id)) {
      return false
    }

    const remainingBudgets = budgets.filter((budget) => budget.id !== id)
    const deletingActiveBudget = activeBudgetId === id
    setData((currentData) => ({
      budgets: currentData.budgets.filter((budget) => budget.id !== id),
      activeBudgetId: deletingActiveBudget
        ? remainingBudgets[0].id
        : currentData.activeBudgetId,
      transactions: currentData.transactions.filter(
        (transaction) => transaction.budgetId !== id,
      ),
    }))
    if (deletingActiveBudget) {
      setSelectedCategory('All')
      setSelectedMonthState('All')
      setSearchQuery('')
    }
    return true
  }

  function setBudgetLimit(newLimit: number): boolean {
    if (!Number.isFinite(newLimit) || newLimit < 0) {
      return false
    }

    setData((currentData) => ({
      ...currentData,
      budgets: currentData.budgets.map((budget) =>
        budget.id === activeBudgetId ? { ...budget, limit: newLimit } : budget,
      ),
    }))
    return true
  }

  function addTransaction(transaction: NewTransaction): boolean {
    const title = transaction.title.trim()
    const amount = Number(transaction.amount)
    const date = transaction.date ?? getLocalDate()

    if (
      title.length === 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !isCategory(transaction.category) ||
      !isDateOnly(date)
    ) {
      return false
    }

    setData((currentData) => ({
      ...currentData,
      transactions: [
        ...currentData.transactions,
        {
          id: createId(),
          title,
          amount,
          category: transaction.category,
          date,
          budgetId: activeBudget.id,
        },
      ],
    }))
    return true
  }

  function deleteTransaction(id: string): void {
    setData((currentData) => ({
      ...currentData,
      transactions: currentData.transactions.filter(
        (transaction) =>
          transaction.id !== id || transaction.budgetId !== activeBudget.id,
      ),
    }))
  }

  function updateTransaction(
    id: string,
    updated: {
      title: string
      amount: number
      category: Category
      date?: string
    },
  ): boolean {
    const title = updated.title.trim()
    const amount = Number(updated.amount)
    const date = updated.date ?? getLocalDate()
    if (
      title.length === 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !isCategory(updated.category) ||
      !isDateOnly(date)
    ) {
      return false
    }

    setData((currentData) => ({
      ...currentData,
      transactions: currentData.transactions.map((transaction) =>
        transaction.id === id && transaction.budgetId === activeBudget.id
          ? { ...transaction, title, amount, category: updated.category, date }
          : transaction,
      ),
    }))
    return true
  }

  function clearTransactions(): void {
    setData((currentData) => ({
      ...currentData,
      transactions: currentData.transactions.filter(
        (transaction) => transaction.budgetId !== activeBudget.id,
      ),
    }))
    setSelectedMonthState('All')
  }

  function exportTransactionsCsv(scope: 'active' | 'all'): void {
    const exportedTransactions =
      scope === 'active' ? slotTransactions : transactions
    const rows: (string | number)[][] = [
      ['Date', 'Slot', 'Title', 'Category', 'Amount (GHS)'],
      ...exportedTransactions.map((transaction) => [
        transaction.date,
        budgets.find((budget) => budget.id === transaction.budgetId)?.name ?? '',
        transaction.title,
        transaction.category,
        transaction.amount,
      ]),
    ]
    const csv = rows
      .map((row) => row.map(escapeCsvField).join(','))
      .join('\r\n')

    downloadFile(
      `smart-spend-${scope}-transactions.csv`,
      `\uFEFF${csv}`,
      'text/csv;charset=utf-8',
    )
  }

  function exportBackupJson(): void {
    const backup = {
      version: 3,
      exportedAt: new Date().toISOString(),
      budgets,
      activeBudgetId,
      transactions,
    }

    downloadFile(
      'smart-spend-backup.json',
      JSON.stringify(backup, null, 2),
      'application/json',
    )
  }

  function importBackupJson(rawJson: string): { ok: boolean; message: string } {
    let parsed: unknown
    try {
      parsed = JSON.parse(rawJson) as unknown
    } catch {
      return { ok: false, message: 'The selected file is not valid JSON.' }
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, message: 'The backup must be a JSON object.' }
    }

    const candidate = parsed as Record<string, unknown>
    if (!Array.isArray(candidate.budgets) || !Array.isArray(candidate.transactions)) {
      return {
        ok: false,
        message: 'The backup must contain budgets and transactions arrays.',
      }
    }
    if (
      candidate.budgets.length === 0 ||
      !candidate.budgets.every(isBudgetSlot) ||
      !candidate.transactions.every(isBackupTransaction)
    ) {
      return {
        ok: false,
        message: 'The backup contains invalid budget or transaction data.',
      }
    }

    const restoredBudgets = candidate.budgets.map((budget) => ({
      ...budget,
      name: budget.name.trim(),
    }))
    const budgetIds = new Set(restoredBudgets.map((budget) => budget.id))
    const transactionIds = new Set<string>()
    const restoredTransactions: Transaction[] = candidate.transactions.map(
      (transaction) => ({
        ...transaction,
        date: normalizeStoredDate(transaction.date),
      }),
    )
    if (
      budgetIds.size !== restoredBudgets.length ||
      restoredTransactions.some((transaction) => {
        if (
          !budgetIds.has(transaction.budgetId) ||
          transactionIds.has(transaction.id)
        ) {
          return true
        }
        transactionIds.add(transaction.id)
        return false
      })
    ) {
      return {
        ok: false,
        message: 'The backup contains duplicate IDs or transactions for unknown budgets.',
      }
    }

    const restoredActiveBudgetId =
      typeof candidate.activeBudgetId === 'string' &&
      budgetIds.has(candidate.activeBudgetId)
        ? candidate.activeBudgetId
        : restoredBudgets[0].id
    const restoredData: BudgetData = {
      budgets: restoredBudgets,
      activeBudgetId: restoredActiveBudgetId,
      transactions: restoredTransactions,
    }
    const saved =
      writeStoredValue(BUDGETS_STORAGE_KEY, JSON.stringify(restoredBudgets)) &&
      writeStoredValue(ACTIVE_BUDGET_STORAGE_KEY, JSON.stringify(restoredActiveBudgetId)) &&
      writeStoredValue(TRANSACTIONS_STORAGE_KEY, JSON.stringify(restoredTransactions))

    if (!saved) {
      return {
        ok: false,
        message: 'The backup is valid, but could not be saved to local storage.',
      }
    }

    setData(restoredData)
    setSelectedCategory('All')
    setSelectedMonthState('All')
    setSearchQuery('')
    return { ok: true, message: 'Backup restored successfully.' }
  }

  return {
    budgets,
    activeBudgetId,
    activeBudget,
    setActiveBudgetId,
    createBudgetSlot,
    renameBudgetSlot,
    deleteBudgetSlot,
    setBudgetLimit,
    transactions,
    slotTransactions,
    totalSpent,
    remaining,
    percentUsed,
    availableMonths,
    selectedCategory,
    setSelectedCategory,
    selectedMonth,
    setSelectedMonth,
    searchQuery,
    setSearchQuery,
    filteredTransactions,
    categoryTotals,
    addTransaction,
    deleteTransaction,
    updateTransaction,
    clearTransactions,
    exportTransactionsCsv,
    exportBackupJson,
    importBackupJson,
  }
}

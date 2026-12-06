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
}

interface BudgetData {
  budgets: BudgetSlot[]
  activeBudgetId: string
  transactions: Transaction[]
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

function isTransaction(value: unknown): value is Omit<Transaction, 'budgetId'> & {
  budgetId?: unknown
} {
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
    typeof candidate.date === 'string' &&
    !Number.isNaN(Date.parse(candidate.date))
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
        budgetId:
          typeof transaction.budgetId === 'string' && transaction.budgetId.length > 0
            ? transaction.budgetId
            : budgets[0].id,
      }))
    : []

  return { budgets, activeBudgetId, transactions }
}

function writeStoredValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch (error) {
    console.error(`Unable to save ${key} to localStorage.`, error)
  }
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
  const filteredTransactions = slotTransactions.filter((transaction) => {
    const matchesCategory =
      selectedCategory === 'All' || transaction.category === selectedCategory
    const matchesSearch = transaction.title
      .toLocaleLowerCase()
      .includes(searchQuery.trim().toLocaleLowerCase())

    return matchesCategory && matchesSearch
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
    setSearchQuery('')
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

    if (
      title.length === 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !isCategory(transaction.category)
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
          date: new Date().toISOString(),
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

  function editTransaction(
    id: string,
    updated: { title: string; amount: number; category: Category },
  ): boolean {
    const title = updated.title.trim()
    const amount = Number(updated.amount)
    if (
      title.length === 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !isCategory(updated.category)
    ) {
      return false
    }

    setData((currentData) => ({
      ...currentData,
      transactions: currentData.transactions.map((transaction) =>
        transaction.id === id && transaction.budgetId === activeBudget.id
          ? { ...transaction, title, amount, category: updated.category }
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
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    filteredTransactions,
    categoryTotals,
    addTransaction,
    deleteTransaction,
    editTransaction,
    clearTransactions,
  }
}

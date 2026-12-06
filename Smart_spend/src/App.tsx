import { useState, type FormEvent } from 'react'
import './App.css'
import SummaryCards from './Components/SummaryCards'
import TransactionForm from './Components/TransactionForm'
import TransactionList from './Components/TransactionList'
import { useBudget } from './hooks/useBudget'

export default function App() {
  const {
    budgets,
    activeBudgetId,
    activeBudget,
    setActiveBudgetId,
    createBudgetSlot,
    renameBudgetSlot,
    deleteBudgetSlot,
    setBudgetLimit,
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
  } = useBudget()
  const [showNewBudgetForm, setShowNewBudgetForm] = useState(false)
  const [newBudgetName, setNewBudgetName] = useState('')
  const [newBudgetLimit, setNewBudgetLimit] = useState('1000')
  const [budgetSlotError, setBudgetSlotError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renamedBudget, setRenamedBudget] = useState(activeBudget.name)

  function handleCreateBudget(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const created = createBudgetSlot(newBudgetName, Number(newBudgetLimit))
    if (!created) {
      setBudgetSlotError('Enter a budget name and a limit of zero or more.')
      return
    }

    setShowNewBudgetForm(false)
    setNewBudgetName('')
    setNewBudgetLimit('1000')
    setBudgetSlotError('')
    setRenaming(false)
  }

  function handleRenameBudget(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!renameBudgetSlot(activeBudget.id, renamedBudget)) {
      setBudgetSlotError('Enter a non-empty budget name.')
      return
    }

    setRenaming(false)
    setBudgetSlotError('')
  }

  function handleActiveBudgetChange(id: string): void {
    setActiveBudgetId(id)
    setRenamedBudget(budgets.find((budget) => budget.id === id)?.name ?? '')
    setRenaming(false)
    setBudgetSlotError('')
  }

  function handleDeleteBudget(): void {
    if (
      budgets.length > 1 &&
      window.confirm(`Delete "${activeBudget.name}" and all of its transactions?`)
    ) {
      deleteBudgetSlot(activeBudget.id)
      const nextBudget = budgets.find((budget) => budget.id !== activeBudget.id)
      setRenamedBudget(nextBudget?.name ?? '')
      setRenaming(false)
      setBudgetSlotError('')
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <span className="brand-mark" aria-hidden="true">S</span>
        <div>
          <h1>Smart Spend</h1>
          <p>Personal budget and spending tracker</p>
        </div>
      </header>

      <section className="budget-switcher card" aria-label="Budget slots">
        <div className="budget-slot-tabs" aria-label="Choose a budget">
          {budgets.map((budget) => (
            <button
              className={`budget-slot-tab${activeBudgetId === budget.id ? ' active' : ''}`}
              type="button"
              key={budget.id}
              aria-pressed={activeBudgetId === budget.id}
              onClick={() => handleActiveBudgetChange(budget.id)}
            >
              {budget.name}
            </button>
          ))}
          <button
            className="button button-small new-budget-btn"
            type="button"
            aria-expanded={showNewBudgetForm}
            onClick={() => {
              setShowNewBudgetForm((visible) => !visible)
              setBudgetSlotError('')
            }}
          >
            + New Budget
          </button>
        </div>

        <div className="budget-slot-actions">
          {!renaming ? (
            <button
              className="button button-quiet button-small"
              type="button"
              onClick={() => {
                setRenamedBudget(activeBudget.name)
                setRenaming(true)
                setBudgetSlotError('')
              }}
            >
              Rename
            </button>
          ) : (
            <form className="slot-inline-form slot-rename-form" onSubmit={handleRenameBudget}>
              <label className="visually-hidden" htmlFor="rename-budget-name">
                New budget name
              </label>
              <input
                id="rename-budget-name"
                type="text"
                required
                value={renamedBudget}
                onChange={(event) => setRenamedBudget(event.currentTarget.value)}
              />
              <button className="button button-primary button-small" type="submit">
                Save Name
              </button>
              <button
                className="button button-quiet button-small"
                type="button"
                onClick={() => {
                  setRenaming(false)
                  setBudgetSlotError('')
                }}
              >
                Cancel
              </button>
            </form>
          )}
          <button
            className="button button-quiet button-small delete-slot-button"
            type="button"
            disabled={budgets.length <= 1}
            onClick={handleDeleteBudget}
          >
            Delete Slot
          </button>
        </div>

        {showNewBudgetForm && (
          <form className="slot-inline-form new-budget-form" onSubmit={handleCreateBudget}>
            <label>
              <span>Budget name</span>
              <input
                type="text"
                required
                placeholder="e.g. Travel"
                value={newBudgetName}
                onChange={(event) => setNewBudgetName(event.currentTarget.value)}
              />
            </label>
            <label>
              <span>Limit (GHS)</span>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={newBudgetLimit}
                onChange={(event) => setNewBudgetLimit(event.currentTarget.value)}
              />
            </label>
            <button className="button button-primary button-small" type="submit">
              Create Budget
            </button>
          </form>
        )}
        {budgetSlotError && <p className="budget-error" role="alert">{budgetSlotError}</p>}
      </section>

      <SummaryCards
        activeBudget={activeBudget}
        totalSpent={totalSpent}
        remaining={remaining}
        percentUsed={percentUsed}
        transactionCount={slotTransactions.length}
        categoryTotals={categoryTotals}
        onUpdateBudget={setBudgetLimit}
      />
      <TransactionForm onAddTransaction={addTransaction} />
      <TransactionList
        filteredTransactions={filteredTransactions}
        totalTransactionCount={slotTransactions.length}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onEditTransaction={editTransaction}
        onDeleteTransaction={deleteTransaction}
        onClearTransactions={clearTransactions}
      />
    </main>
  )
}

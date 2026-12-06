import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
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
  } = useBudget()
  const [showNewBudgetForm, setShowNewBudgetForm] = useState(false)
  const [newBudgetName, setNewBudgetName] = useState('')
  const [newBudgetLimit, setNewBudgetLimit] = useState('1000')
  const [budgetSlotError, setBudgetSlotError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renamedBudget, setRenamedBudget] = useState(activeBudget.name)
  const [exportStatus, setExportStatus] = useState('')
  const backupFileInputRef = useRef<HTMLInputElement | null>(null)

  function handleCsvExport(scope: 'active' | 'all'): void {
    try {
      exportTransactionsCsv(scope)
      setExportStatus(
        scope === 'active'
          ? 'Current slot CSV downloaded.'
          : 'All slots CSV downloaded.',
      )
    } catch (error) {
      console.error('Unable to export CSV file.', error)
      setExportStatus('Unable to export the CSV file.')
    }
  }

  function handleJsonExport(): void {
    try {
      exportBackupJson()
      setExportStatus('JSON backup downloaded.')
    } catch (error) {
      console.error('Unable to export JSON backup.', error)
      setExportStatus('Unable to download the JSON backup.')
    }
  }

  async function handleBackupFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) {
      return
    }

    try {
      const result = importBackupJson(await file.text())
      setExportStatus(result.message)
    } catch (error) {
      console.error('Unable to read backup file.', error)
      setExportStatus('Unable to read the selected backup file.')
    } finally {
      input.value = ''
    }
  }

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
        <div className="budget-switcher-main-row">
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
            <button
              className="button button-quiet button-small delete-slot-button"
              type="button"
              disabled={budgets.length <= 1}
              onClick={handleDeleteBudget}
            >
              Delete Slot
            </button>
          </div>
        </div>

        {(showNewBudgetForm || renaming) && (
          <div className="budget-switcher-form-row">
            {renaming && (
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
          </div>
        )}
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
        availableMonths={availableMonths}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onUpdateTransaction={updateTransaction}
        onDeleteTransaction={deleteTransaction}
        onClearTransactions={clearTransactions}
      />
      <section className="card backup-section" aria-labelledby="backup-heading">
        <div className="backup-heading">
          <div>
            <h2 id="backup-heading">Data Backup &amp; Export</h2>
            <p>Download transaction data or restore a JSON backup.</p>
          </div>
          <div className="backup-actions">
            <button
              className="button button-small backup-button"
              type="button"
              onClick={() => handleCsvExport('active')}
            >
              Export CSV (Current Slot)
            </button>
            <button
              className="button button-small backup-button"
              type="button"
              onClick={() => handleCsvExport('all')}
            >
              Export CSV (All Slots)
            </button>
            <button
              className="button button-small backup-button"
              type="button"
              onClick={handleJsonExport}
            >
              Download JSON Backup
            </button>
            <input
              ref={backupFileInputRef}
              className="backup-file-input"
              type="file"
              accept=".json,application/json"
              aria-label="Choose a JSON backup file"
              onChange={handleBackupFileChange}
            />
            <button
              className="button button-small backup-button"
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
            >
              Restore JSON
            </button>
          </div>
        </div>
        {exportStatus && <p className="export-status" role="status">{exportStatus}</p>}
      </section>
    </main>
  )
}

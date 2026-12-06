import { useState, type FormEvent } from 'react'
import type { BudgetSlot, Category } from '../hooks/useBudget'

interface SummaryCardsProps {
  activeBudget: BudgetSlot
  totalSpent: number
  remaining: number
  percentUsed: number
  transactionCount: number
  categoryTotals: Record<Category, number>
  onUpdateBudget: (budgetLimit: number) => boolean
}

const categories: readonly Category[] = [
  'Food',
  'Transport',
  'Data/Bills',
  'Entertainment',
  'Other',
]

const amountFormatter = new Intl.NumberFormat('en-GH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export default function SummaryCards({
  activeBudget,
  totalSpent,
  remaining,
  percentUsed,
  transactionCount,
  categoryTotals,
  onUpdateBudget,
}: SummaryCardsProps) {
  const [budgetDraft, setBudgetDraft] = useState({
    budgetId: activeBudget.id,
    value: String(activeBudget.limit),
    error: '',
  })
  const draftMatchesActiveBudget = budgetDraft.budgetId === activeBudget.id
  const budgetInput = draftMatchesActiveBudget
    ? budgetDraft.value
    : String(activeBudget.limit)
  const budgetError = draftMatchesActiveBudget ? budgetDraft.error : ''

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const updatedLimit = Number(budgetInput)
    const updated = onUpdateBudget(updatedLimit)
    if (updated) {
      setBudgetDraft({
        budgetId: activeBudget.id,
        value: String(updatedLimit),
        error: '',
      })
    } else {
      setBudgetDraft({
        budgetId: activeBudget.id,
        value: budgetInput,
        error: 'Enter a budget of zero or more.',
      })
    }
  }

  const alertLevel = percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'safe'
  const progressWidth = Math.min(Math.max(percentUsed, 0), 100)

  return (
    <>
      <section className="summary-section" aria-label="Budget summary">
        <div className="summary-grid">
          <article className="card summary-card">
            <div className="summary-card-heading">
              <h2>Budget Limit</h2>
            </div>
            <p className="summary-value">GHS {amountFormatter.format(activeBudget.limit)}</p>
            <form className="cap-form" onSubmit={handleSubmit}>
              <label htmlFor="budget-limit">Set budget limit in GHS</label>
              <input
                id="budget-limit"
                name="budgetLimit"
                type="number"
                min="0"
                step="any"
                required
                value={budgetInput}
                onChange={(event) =>
                  setBudgetDraft({
                    budgetId: activeBudget.id,
                    value: event.currentTarget.value,
                    error: '',
                  })
                }
              />
              <button className="button button-primary button-small" type="submit">
                Set Limit
              </button>
            </form>
            {budgetError && <p className="budget-error" role="alert">{budgetError}</p>}
          </article>

          <article className="card summary-card summary-card-spent">
            <div className="summary-card-heading">
              <h2>Total Spent</h2>
            </div>
            <p className="summary-value">GHS {amountFormatter.format(totalSpent)}</p>
            <p className="summary-meta">
              {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}
            </p>
          </article>

          <article className="card summary-card">
            <div className="summary-card-heading">
              <h2>Remaining</h2>
              <span className={`status-pill${remaining < 0 ? ' over-budget' : ''}`}>
                {remaining < 0 ? 'Over Budget' : 'On Track'}
              </span>
            </div>
            <p className={`summary-value ${remaining < 0 ? 'negative' : 'positive'}`}>
              GHS {amountFormatter.format(remaining)}
            </p>
            <p className="summary-meta">Available from {activeBudget.name}</p>
          </article>
        </div>

        <div className={`budget-progress budget-progress-${alertLevel}`}>
          <div className="budget-progress-heading">
            <span>{activeBudget.name} budget used</span>
            <span>{percentUsed.toFixed(0)}%</span>
          </div>
          <div
            className="budget-progress-track"
            role="progressbar"
            aria-label={`${activeBudget.name} budget used`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressWidth}
          >
            <span
              className="budget-progress-value"
              style={{ width: `${progressWidth}%` }}
            />
          </div>
          {alertLevel === 'warning' && (
            <p className="threshold-alert threshold-alert-warning" role="status">
              Heads up: You've used {percentUsed.toFixed(0)}% of your {activeBudget.name} budget.
            </p>
          )}
          {alertLevel === 'exceeded' && (
            <p className="threshold-alert threshold-alert-exceeded" role="alert">
              Budget exceeded! You are GHS {amountFormatter.format(Math.abs(remaining))} over your{' '}
              {activeBudget.name} limit.
            </p>
          )}
        </div>
      </section>

      <section className="card category-breakdown" aria-labelledby="category-breakdown-heading">
        <div className="breakdown-heading">
          <div>
            <h2 id="category-breakdown-heading">Spending by Category</h2>
            <p>Based on {activeBudget.name} transactions</p>
          </div>
        </div>
        <ul className="category-breakdown-list">
          {categories.map((category) => {
            const amount = categoryTotals[category]
            const proportion =
              totalSpent > 0 ? Math.min((amount / totalSpent) * 100, 100) : 0

            return (
              <li className="category-breakdown-item" key={category}>
                <div className="category-breakdown-label">
                  <span>{category}</span>
                  <span>GHS {amountFormatter.format(amount)}</span>
                </div>
                <div
                  className="category-progress-track"
                  role="progressbar"
                  aria-label={`${category} share of total spending`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={proportion}
                >
                  <span
                    className="category-progress-value"
                    style={{ width: `${proportion}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}

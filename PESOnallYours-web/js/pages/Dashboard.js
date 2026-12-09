/**
 * Dashboard — balance tiles, collections-vs-expenses donut, recent
 * activity, upcoming dues, and an active-challenge teaser.
 * Reads everything from the store so a page refresh renders the same view.
 */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { escapeHTML, formatPeso, formatDate } from '../lib/format.js';
import {
  calculateTotals, filterByPeriod, upcomingDues, challengeProgressPercent,
  groupExpensesByCategory, daysUntilDate,
} from '../lib/calculations.js';
import { getCoachAdvice, buildCoachSummary } from '../lib/ai.js';
import { cssVar } from '../lib/theme.js';

/* Palette validated against the dark surface (#121826) with the dataviz
   validator: collections green #239a5b, expenses #e74c3c. Two series, so
   the legend is always shown and slices are direct-labeled where they are
   wide enough — identity is never color-alone. */
const CHART_COLORS = {
  collections: '#239a5b',
  expenses: '#e74c3c',
};

/** Draw the series name + value on each slice that is wide enough. */
const sliceLabelPlugin = {
  id: 'sliceLabels',
  afterDatasetsDraw(chart) {
    const meta = chart.getDatasetMeta(0);
    const values = chart.data.datasets[0].data;
    const total = values.reduce((a, b) => a + b, 0);
    const ctx = chart.ctx;
    meta.data.forEach((arc, i) => {
      const value = values[i] || 0;
      if (total <= 0 || value / total < 0.1) return; // legend covers slivers
      const { x, y } = arc.tooltipPosition();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 13px "Space Grotesk", sans-serif';
      ctx.fillStyle = cssVar('--color-fg') || '#f0f2f5';
      ctx.fillText(chart.data.labels[i], x, y - 9);
      ctx.font = '500 12px "DM Sans", sans-serif';
      ctx.fillStyle = cssVar('--color-fg-muted') || '#8b95a6';
      ctx.fillText(formatPeso(value), x, y + 9);
      ctx.restore();
    });
  },
};

function groupTransactions() {
  const gid = store.activeGroupId;
  return store.transactions.filter(t => t.groupId === gid);
}

function txIcon(type) {
  return type === 'in'
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="17 7 7 17"/><polyline points="8 7 17 17 17 10"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="7 17 17 7"/><polyline points="16 7 17 17 17 10"/></svg>';
}

const ARROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

export const Dashboard = {
  chart: null,

  render() {
    const txs = groupTransactions();
    const monthTxs = filterByPeriod(txs, 'monthly');
    const month = calculateTotals(monthTxs);
    const all = calculateTotals(txs);

    const recent = [...txs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);

    const dues = upcomingDues(
      store.recurringItems.filter(r => r.groupId === store.activeGroupId),
      4,
    );

    const challenge = store.challenges.find(
      c => c.groupId === store.activeGroupId && c.status === 'active',
    );

    return `
      <div class="page dashboard">
        <h1 class="dash-title">Dashboard</h1>

        <!-- Balance tiles -->
        <section class="dash-tiles" aria-label="Balances">
          <div class="card dash-tile dash-tile-balance">
            <div class="dash-tile-label">Balance</div>
            <div class="dash-tile-value">${formatPeso(all.balance)}</div>
            <div class="dash-tile-sub text-muted">${monthTxs.length} transaction${monthTxs.length === 1 ? '' : 's'} this month</div>
          </div>
          <div class="card dash-tile">
            <div class="dash-tile-label">This month's collections</div>
            <div class="dash-tile-value text-income">+${formatPeso(month.totalIncome)}</div>
            <div class="dash-tile-sub text-muted">money in, ${month.totalIncome === 0 ? 'nothing yet' : `${monthTxs.filter(t => t.type === 'in').length} entries`}</div>
          </div>
          <div class="card dash-tile">
            <div class="dash-tile-label">This month's expenses</div>
            <div class="dash-tile-value text-expense">−${formatPeso(month.totalExpenses)}</div>
            <div class="dash-tile-sub text-muted">money out, ${month.totalExpenses === 0 ? 'nothing yet' : `${monthTxs.filter(t => t.type === 'out').length} entries`}</div>
          </div>
        </section>

        <!-- Donut + upcoming dues -->
        <section class="dash-main">
          <div class="card dash-chart-card">
            <div class="dash-card-header">
              <h2>Collections vs. Expenses</h2>
              <span class="dash-card-sub text-muted">This month</span>
            </div>
            ${month.totalIncome + month.totalExpenses === 0 ? `
              <div class="empty-state chart-empty">
                <div class="empty-state-icon">${ARROW}</div>
                <div class="empty-state-title">No money moved this month</div>
                <div class="empty-state-text">Once a transaction is recorded, the breakdown shows up here.</div>
              </div>
            ` : `
              <div class="chart-container">
                <canvas id="donut" aria-label="Collections versus expenses, this month"></canvas>
              </div>
            `}
          </div>

          <div class="card">
            <div class="dash-card-header">
              <h2>Upcoming Dues</h2>
              <a class="dash-card-link" href="#/recurring">View all</a>
            </div>
            ${dues.length === 0 ? `
              <div class="empty-state compact">
                <div class="empty-state-title">Nothing due soon</div>
                <div class="empty-state-text">Recurring items with a future due date will appear here.</div>
              </div>
            ` : `
              <div class="list">
                ${dues.map(r => `
                  <div class="list-row due-row">
                    <div class="list-row-icon text-${r.isExpense ? 'expense' : 'income'}">${ARROW}</div>
                    <div class="list-row-content">
                      <div class="list-row-title">${escapeHTML(r.title)}</div>
                      <div class="list-row-subtitle">Due ${formatDate(r.nextDueDate)} · ${escapeHTML(r.frequency)}</div>
                    </div>
                    <div class="list-row-actions">
                      <span class="due-amount text-${r.isExpense ? 'expense' : 'income'}">${r.isExpense ? '−' : '+'}${formatPeso(r.amount)}</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </section>

        <!-- Recent activity + challenge teaser -->
        <section class="dash-secondary">
          <div class="card">
            <div class="dash-card-header">
              <h2>Recent Activity</h2>
              <a class="dash-card-link" href="#/transactions">View all</a>
            </div>
            ${recent.length === 0 ? `
              <div class="empty-state compact">
                <div class="empty-state-title">No transactions yet</div>
                <div class="empty-state-text">Recorded transactions will show up here, newest first.</div>
              </div>
            ` : `
              <div class="list">
                ${recent.map(t => `
                  <a class="list-row txn-row" href="#/transactions/${encodeURIComponent(t.id)}">
                    <div class="list-row-icon text-${t.type === 'in' ? 'income' : 'expense'}">${txIcon(t.type)}</div>
                    <div class="list-row-content">
                      <div class="list-row-title">${escapeHTML(t.category)}${t.eventTag ? ` · ${escapeHTML(t.eventTag)}` : ''}</div>
                      <div class="list-row-subtitle">${formatDate(t.date)}${t.notes ? ` · ${escapeHTML(t.notes)}` : ''}</div>
                    </div>
                    <div class="list-row-actions">
                      <span class="txn-amount text-${t.type === 'in' ? 'income' : 'expense'}">${t.type === 'in' ? '+' : '−'}${formatPeso(t.amount)}</span>
                    </div>
                  </a>
                `).join('')}
              </div>
            `}
          </div>

          <div class="card">
            <div class="dash-card-header">
              <h2>Active Challenge</h2>
              <a class="dash-card-link" href="#/challenges">See all</a>
            </div>
            ${!challenge ? `
              <div class="empty-state compact">
                <div class="empty-state-title">No active challenge</div>
                <div class="empty-state-text">Join a challenge from the Challenges page and your progress will show up here.</div>
              </div>
            ` : this._challengeTeaser(challenge)}
          </div>

          <!-- AI Coach: tap to get tips. Only summary numbers are sent, never raw records. -->
          <div class="card" id="ai-coach-card">
            <div class="dash-card-header">
              <h2>AI Coach</h2>
              <span class="chip" id="ai-coach-status">Not run</span>
            </div>
            <div id="ai-coach-content">
              <div class="empty-state compact">
                <div class="empty-state-title">Get 2–3 quick tips</div>
                <div class="empty-state-text">Turns this month's budgets, top spending, and challenge progress into plain advice. Only summary numbers are sent.</div>
              </div>
            </div>
            <button type="button" class="btn btn-primary ai-coach-btn" id="ai-coach-btn">Get tips</button>
          </div>
        </section>
      </div>
    `;
  },

  _challengeTeaser(c) {
    const pct = c.isJoined
      ? challengeProgressPercent(c.userCheckIns, c.durationDays, c.dailyLimitAmount)
      : 0;
    const daysLeft = c.endDate ? formatDate(c.endDate) : '';
    return `
      <div class="challenge-teaser">
        <div class="challenge-teaser-head">
          <div>
            <div class="challenge-teaser-title">${escapeHTML(c.title)}</div>
            <div class="challenge-teaser-sub text-muted">${escapeHTML(c.description)}${daysLeft ? ` · ends ${escapeHTML(daysLeft)}` : ''}</div>
          </div>
          ${c.isJoined
            ? "<span class=\"chip chip-income challenge-teaser-chip\">You're in</span>"
            : '<span class="chip challenge-teaser-chip">Not joined</span>'}
        </div>
        ${c.isJoined ? `
          <div class="progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill progress-fill-income" style="width: ${pct}%"></div>
          </div>
          <div class="challenge-teaser-pct text-muted">${pct}% of ${c.durationDays} days${c.dailyLimitAmount ? ` (limit ${formatPeso(c.dailyLimitAmount)}/day)` : ''}</div>
        ` : `
          <button class="btn btn-primary challenge-teaser-join" data-action="join-challenge">Join challenge</button>
        `}
      </div>
    `;
  },

  async mount(root) {
    // Join CTA on the teaser routes to the (Phase 5) challenges page.
    root.querySelector('[data-action="join-challenge"]')
      ?.addEventListener('click', () => navigate('/challenges'));

    root.querySelector('#ai-coach-btn')?.addEventListener('click', () => this._loadCoachAdvice(root));

    const canvas = root.querySelector('#donut');
    if (canvas && typeof Chart !== 'undefined') {
      const txs = filterByPeriod(groupTransactions(), 'monthly');
      const { totalIncome, totalExpenses } = calculateTotals(txs);
      this.chart = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: ['Collections', 'Expenses'],
          datasets: [{
            data: [totalIncome, totalExpenses],
            backgroundColor: [CHART_COLORS.collections, CHART_COLORS.expenses],
            borderWidth: 0,
            spacing: 2, // gap between slices, works on any (glass) surface
            hoverOffset: 6,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: cssVar('--color-fg-muted') || '#8b95a6',
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                boxHeight: 8,
                padding: 16,
                font: { family: 'DM Sans', size: 12 },
              },
            },
            tooltip: {
              callbacks: {
                label: ctx => ` ${ctx.label}: ${formatPeso(ctx.parsed)}`,
              },
            },
          },
        },
        plugins: [sliceLabelPlugin],
      });
    }
  },

  unmount() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  },

  /** Aggregate-only payload: percentages and totals, no rows, names, or ids. */
  _coachSummary() {
    const gid = store.activeGroupId;
    const monthTxs = filterByPeriod(groupTransactions(), 'monthly');
    const challenge = store.challenges.find(c => c.groupId === gid && c.status === 'active' && c.isJoined);
    return buildCoachSummary({
      month: calculateTotals(monthTxs),
      expenseByCategory: groupExpensesByCategory(monthTxs),
      budgets: store.budgets.filter(b => b.groupId === gid),
      goals: store.goals
        .filter(g => g.groupId === gid)
        .map(g => ({ ...g, daysLeft: g.deadline ? daysUntilDate(g.deadline) : undefined })),
      challenge: challenge
        ? {
            title: challenge.title,
            progressPercent: challengeProgressPercent(challenge.userCheckIns, challenge.durationDays, challenge.dailyLimitAmount),
            daysLeft: challenge.endDate ? daysUntilDate(challenge.endDate) : undefined,
          }
        : null,
    });
  },

  async _loadCoachAdvice(root) {
    const statusEl = root.querySelector('#ai-coach-status');
    const contentEl = root.querySelector('#ai-coach-content');
    const btn = root.querySelector('#ai-coach-btn');
    if (!contentEl || !btn) return;

    btn.disabled = true;
    btn.textContent = 'Thinking…';
    statusEl.textContent = 'Working';
    contentEl.setAttribute('aria-busy', 'true');
    contentEl.innerHTML = `
      <div class="ai-coach-skeleton" aria-hidden="true">
        <div class="skeleton-line"></div><div class="skeleton-line short"></div><div class="skeleton-line"></div>
      </div>`;

    try {
      const advice = await getCoachAdvice(this._coachSummary());
      const online = advice.source === 'ai';
      statusEl.textContent = online ? 'AI' : 'Offline tips';
      statusEl.className = `chip ${online ? 'chip-income' : 'chip-badge'}`;
      contentEl.innerHTML = `
        <div class="ai-coach-advice">${escapeHTML(advice.advice)}</div>
        ${advice.warnings?.length ? `
          <div class="ai-coach-warnings">
            ${advice.warnings.map(w => `<div class="ai-coach-warning">${escapeHTML(w)}</div>`).join('')}
          </div>` : ''}
        ${advice.suggestions?.length ? `
          <div class="ai-coach-suggestions">
            <div class="ai-coach-suggestions-title">Tips</div>
            <ul>${advice.suggestions.map(t => `<li>${escapeHTML(t)}</li>`).join('')}</ul>
          </div>` : ''}
      `;
    } catch (e) {
      console.warn('[Dashboard] AI Coach failed:', e);
      statusEl.textContent = 'Unavailable';
      statusEl.className = 'chip chip-badge';
      contentEl.innerHTML = `
        <div class="empty-state compact">
          <div class="empty-state-title">Couldn't get tips right now</div>
          <div class="empty-state-text">Try again in a moment.</div>
        </div>`;
    } finally {
      contentEl.removeAttribute('aria-busy');
      btn.disabled = false;
      btn.textContent = 'Refresh tips';
    }
  },
};

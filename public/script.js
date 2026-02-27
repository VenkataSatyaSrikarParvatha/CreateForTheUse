async function fetchJSON(url, options) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json();
}

function getCurrentUser() {
  const raw = localStorage.getItem('puregrid:user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setCurrentUser(user) {
  if (!user) {
    localStorage.removeItem('puregrid:user');
  } else {
    localStorage.setItem('puregrid:user', JSON.stringify(user));
  }
}

function requireUser() {
  const user = getCurrentUser();
  if (!user && !location.pathname.endsWith('/index.html') && location.pathname !== '/') {
    location.href = '/index.html';
  }
  return user;
}

function renderAdminLink(user) {
  const adminLink = document.getElementById('admin-link');
  if (!adminLink || !user) return;
  if (user.role === 'admin') {
    adminLink.classList.remove('hidden');
  } else {
    adminLink.classList.add('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      setCurrentUser(null);
      location.href = '/index.html';
    });
  }

  if (location.pathname.endsWith('/index.html') || location.pathname === '/') {
    initLoginPage();
  } else if (location.pathname.endsWith('/dashboard.html')) {
    initDashboardPage();
  } else if (location.pathname.endsWith('/plans.html')) {
    initPlansPage();
  } else if (location.pathname.endsWith('/support.html')) {
    initSupportPage();
  } else if (location.pathname.endsWith('/admin.html')) {
    initAdminPage();
  }
});

function initLoginPage() {
  const form = document.getElementById('login-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    try {
      const user = await fetchJSON('/api/users/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setCurrentUser(user);
      if (user.role === 'admin') {
        location.href = '/admin.html';
      } else {
        location.href = '/dashboard.html';
      }
    } catch (err) {
      alert('Login failed. Check email/password or use a demo account.');
      console.error(err);
    }
  });
}

async function initDashboardPage() {
  const user = requireUser();
  if (!user) return;
  renderAdminLink(user);

  try {
    const summary = await fetchJSON(`/api/dashboard/${user.id}/summary`);
    const charts = await fetchJSON(`/api/dashboard/${user.id}/charts`);

    document.getElementById('welcome-title').textContent = `Welcome, ${summary.user.name}`;
    document.getElementById('plan-label').textContent = `Plan: ${summary.user.plan_type}`;
    if (summary.efficiency) {
      document.getElementById('efficiency-badge').textContent =
        `${summary.efficiency.badge} • Score ${summary.efficiency.score}`;
    }

    if (summary.current) {
      document.getElementById('current-bill').textContent =
        `₹${summary.current.bill.finalAmount.toFixed(2)}`;
      document.getElementById('current-month-label').textContent =
        `Month: ${summary.current.month}`;
    }

    if (summary.projected && summary.projected.projectedBill) {
      document.getElementById('projected-bill').textContent =
        `₹${summary.projected.projectedBill.finalAmount.toFixed(2)}`;
      document.getElementById('projected-note').textContent =
        `Projection based on usage in ${summary.projected.sourceMonth}.`;
    } else {
      document.getElementById('projected-note').textContent =
        'Projection shown when enough in-month data is available.';
    }

    if (summary.budget) {
      const b = summary.budget;
      document.getElementById('budget-status').textContent =
        `Budget: ₹${b.budgetAmount.toFixed(0)} • Estimated: ₹${b.estimatedBill.toFixed(
          0
        )} • Status: ${b.level}`;
    }

    if (summary.anomaly) {
      document.getElementById('anomaly-status').textContent =
        summary.anomaly.hasAnomaly
          ? `Unusual change detected: ${summary.anomaly.changePercent.toFixed(
              1
            )}% vs previous month.`
          : 'No major usage anomalies detected.';
    }

    if (summary.sustainability) {
      const s = summary.sustainability;
      if (s.co2SavedKg > 0) {
        document.getElementById(
          'sustainability-status'
        ).textContent = `Approx. CO₂ saved: ${s.co2SavedKg.toFixed(
          1
        )} kg • ≈ ${s.treesEquivalent.toFixed(1)} trees.`;
      } else {
        document.getElementById('sustainability-status').textContent =
          'Enable solar export to start tracking CO₂ savings.';
      }
    }

    renderUsageChart(charts);

    renderExplanationFromCurrent(summary);

    const refreshBtn = document.getElementById('refresh-explanation');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        try {
          const fresh = await fetchJSON(
            `/api/billing/${user.id}/current`
          );
          renderExplanationFromCurrent(fresh);
        } catch (err) {
          console.error(err);
        }
      });
    }

    const simBtn = document.getElementById('run-simulation');
    if (simBtn && summary.current) {
      simBtn.addEventListener('click', async () => {
        try {
          const sim = await fetchJSON('/api/plans/simulate', {
            method: 'POST',
            body: JSON.stringify({
              userId: user.id,
              month: summary.current.month,
            }),
          });
          renderSimulation(sim, summary.current.month);
        } catch (err) {
          console.error(err);
        }
      });
    }

    await loadSavingsTips(user.id);

    const refreshSavings = document.getElementById('refresh-savings');
    if (refreshSavings) {
      refreshSavings.addEventListener('click', async () => {
        await loadSavingsTips(user.id);
      });
    }

    const askForm = document.getElementById('ai-ask-form');
    if (askForm) {
      askForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const question = document
          .getElementById('ai-question')
          .value.trim();
        if (!question) return;
        const answerEl = document.getElementById('ai-answer');
        answerEl.textContent = 'Thinking...';
        try {
          const res = await fetchJSON('/api/ai/ask', {
            method: 'POST',
            body: JSON.stringify({ userId: user.id, question }),
          });
          answerEl.textContent = res.answer;
        } catch (err) {
          console.error(err);
          answerEl.textContent =
            'Sorry, I could not answer right now. Please try again shortly.';
        }
      });
    }
  } catch (err) {
    console.error(err);
    alert('Failed to load dashboard.');
  }
}

async function loadSavingsTips(userId) {
  try {
    const tips = await fetchJSON('/api/ai/savings-tips', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    const summaryEl = document.getElementById('savings-summary');
    const listEl = document.getElementById('savings-quickwins');
    if (!summaryEl || !listEl) return;
    summaryEl.textContent = tips.summary;
    listEl.innerHTML = '';
    (tips.quickWins || []).forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      listEl.appendChild(li);
    });
  } catch (err) {
    console.error(err);
  }
}

function renderExplanationFromCurrent(payload) {
  const container = document.getElementById('ai-messages');
  if (!container || !payload.explanation) return;
  const { summary, messages, suggestions } = payload.explanation;
  container.innerHTML = '';
  const s = document.createElement('p');
  s.className = 'muted';
  s.textContent = summary;
  container.appendChild(s);
  const list = document.createElement('ul');
  messages.forEach((m) => {
    const li = document.createElement('li');
    li.textContent = m;
    list.appendChild(li);
  });
  container.appendChild(list);
  if (suggestions && suggestions.length) {
    const h = document.createElement('h4');
    h.textContent = 'Suggestions';
    container.appendChild(h);
    const sugList = document.createElement('ul');
    suggestions.forEach((m) => {
      const li = document.createElement('li');
      li.textContent = m;
      sugList.appendChild(li);
    });
    container.appendChild(sugList);
  }
}

function renderUsageChart(charts) {
  const ctx = document.getElementById('usageChart');
  if (!ctx) return;
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: charts.labels,
      datasets: [
        {
          label: 'Usage (units)',
          data: charts.usageValues,
          borderColor: '#22c55e',
          tension: 0.2,
        },
        {
          label: 'Bill (₹)',
          data: charts.billValues,
          borderColor: '#38bdf8',
          tension: 0.2,
        },
      ],
    },
    options: {
      plugins: {
        legend: {
          labels: { color: '#e5e7eb' },
        },
      },
      scales: {
        x: {
          ticks: { color: '#9ca3af' },
        },
        y: {
          ticks: { color: '#9ca3af' },
        },
      },
    },
  });
}

function renderSimulation(sim, month) {
  const container = document.getElementById('simulation-results');
  if (!container) return;
  container.innerHTML = '';
  const title = document.createElement('p');
  title.className = 'muted';
  title.textContent = `Simulated bill for ${month}:`;
  container.appendChild(title);
  const list = document.createElement('ul');
  Object.entries(sim).forEach(([plan, b]) => {
    const li = document.createElement('li');
    li.textContent = `${plan}: ₹${b.finalAmount.toFixed(2)}`;
    list.appendChild(li);
  });
  container.appendChild(list);
}

async function initPlansPage() {
  const user = requireUser();
  if (!user) return;
  renderAdminLink(user);
  try {
    const plans = await fetchJSON('/api/plans');
    const container = document.getElementById('plans-container');
    plans.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.innerHTML = `
        <h2>${p.name}</h2>
        <p class="muted">${p.description}</p>
        <p class="muted"><strong>Ideal for:</strong> ${p.idealFor}</p>
      `;
      container.appendChild(card);
    });

    const recBtn = document.getElementById('plan-recommend-btn');
    const recOut = document.getElementById('plan-recommendation');
    recBtn.addEventListener('click', async () => {
      try {
        const rec = await fetchJSON(`/api/plans/recommendation/${user.id}`);
        recOut.textContent = `Recommended: ${rec.recommendedPlan} — ${rec.reason}`;
      } catch (err) {
        console.error(err);
      }
    });

    const askForm = document.getElementById('plan-ask-form');
    const askAnswer = document.getElementById('plan-ask-answer');
    askForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = document
        .getElementById('plan-ask-question')
        .value.trim();
      if (!q) return;
      askAnswer.textContent = 'Thinking about your situation...';
      try {
        const res = await fetchJSON('/api/ai/ask', {
          method: 'POST',
          body: JSON.stringify({ userId: user.id, question: q }),
        });
        askAnswer.textContent = res.answer;
      } catch (err) {
        console.error(err);
        askAnswer.textContent =
          'Sorry, I could not answer right now. Please try again shortly.';
      }
    });
  } catch (err) {
    console.error(err);
  }
}

async function initSupportPage() {
  const user = requireUser();
  if (!user) return;
  renderAdminLink(user);
  await loadTickets(user.id);

  const form = document.getElementById('ticket-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const issue = document.getElementById('ticket-issue').value.trim();
    if (!issue) return;
    try {
      await fetchJSON('/api/support', {
        method: 'POST',
        body: JSON.stringify({ userId: user.id, issue }),
      });
      document.getElementById('ticket-issue').value = '';
      await loadTickets(user.id);
    } catch (err) {
      console.error(err);
    }
  });
}

async function loadTickets(userId) {
  try {
    const tickets = await fetchJSON(`/api/support/${userId}`);
    const list = document.getElementById('tickets-list');
    list.innerHTML = '';
    if (!tickets.length) {
      list.textContent = 'No tickets yet.';
      return;
    }
    tickets.forEach((t) => {
      const item = document.createElement('div');
      item.className = 'ticket-item';
      item.innerHTML = `
        <p class="muted">Status: ${t.status} • Created: ${t.created_at}</p>
        <p><strong>Issue:</strong> ${t.issue}</p>
        <p class="muted"><strong>AI summary (for agent):</strong></p>
        <pre>${t.ai_summary}</pre>
      `;
      list.appendChild(item);
    });
  } catch (err) {
    console.error(err);
  }
}

async function initAdminPage() {
  const user = requireUser();
  if (!user) return;
  if (user.role !== 'admin') {
    alert('Admin access only.');
    location.href = '/dashboard.html';
    return;
  }

  try {
    const data = await fetchJSON('/api/dashboard/admin/summary');
    const m = data.users;

    document.getElementById('admin-total-users').textContent =
      m.totalUsers;
    document.getElementById('admin-total-revenue').textContent =
      `₹${m.totalRevenue.toFixed(0)}`;
    document.getElementById('admin-open-tickets').textContent =
      m.openTickets;
    document.getElementById('admin-green-users').textContent =
      m.solarUsers;

    renderPlansChart(m.planCounts);

    if (data.ai) {
      const aiSummaryEl = document.getElementById('admin-ai-summary');
      const aiRecsEl = document.getElementById('admin-ai-recommendations');
      aiSummaryEl.textContent = data.ai.summary;
      aiRecsEl.innerHTML = '';
      data.ai.recommendations.forEach((r) => {
        const li = document.createElement('li');
        li.textContent = r;
        aiRecsEl.appendChild(li);
      });
    }

    const ticketsList = document.getElementById('tickets-list');
    ticketsList.innerHTML = '';
    data.tickets.forEach((t) => {
      const div = document.createElement('div');
      div.className = 'ticket-item';
      div.innerHTML = `
        <p class="muted">User ${t.user_id} • Status: ${t.status} • Created: ${t.created_at}</p>
        <p>${t.issue}</p>
      `;
      ticketsList.appendChild(div);
    });
  } catch (err) {
    console.error(err);
  }
}

function renderPlansChart(planCounts) {
  const ctx = document.getElementById('plansChart');
  if (!ctx) return;
  const labels = Object.keys(planCounts);
  const values = Object.values(planCounts);
  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: ['#22c55e', '#38bdf8', '#eab308'],
        },
      ],
    },
    options: {
      plugins: {
        legend: {
          labels: { color: '#e5e7eb' },
        },
      },
    },
  });
}


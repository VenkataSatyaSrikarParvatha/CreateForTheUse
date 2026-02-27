const { run, all } = require('./db');

async function tableEmpty(table) {
  const rows = await all(`SELECT COUNT(*) as count FROM ${table}`);
  return rows[0].count === 0;
}

async function initDb() {
  await run(`CREATE TABLE IF NOT EXISTS USERS (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT,
    plan_type TEXT NOT NULL,
    solar_enabled INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'customer'
  )`);

  await run(`CREATE TABLE IF NOT EXISTS USAGE (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    month TEXT NOT NULL,
    total_units INTEGER NOT NULL,
    peak_units INTEGER NOT NULL,
    off_peak_units INTEGER NOT NULL,
    solar_generated INTEGER NOT NULL,
    solar_exported INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES USERS(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS BILLING (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    month TEXT NOT NULL,
    base_amount REAL NOT NULL,
    discount REAL NOT NULL,
    solar_credit REAL NOT NULL,
    final_amount REAL NOT NULL,
    carry_forward_credit REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES USERS(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS SUPPORT_TICKETS (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    issue TEXT NOT NULL,
    status TEXT NOT NULL,
    ai_summary TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES USERS(id)
  )`);

  const usersEmpty = await tableEmpty('USERS');

  if (usersEmpty) {
    await seedUsers();
    await seedUsage();
    await seedSupportTickets();
  }
}

async function seedUsers() {
  const users = [
    ['Rahul Sharma', 'rahul@example.com', 'pass123', 'home', 0, 'customer'],
    ['Priya Mehta', 'priya@example.com', 'pass123', 'professional', 0, 'customer'],
    ['Arjun Reddy', 'arjun@example.com', 'pass123', 'green', 1, 'customer'],
    ['Sneha Kapoor', 'sneha@example.com', 'pass123', 'home', 0, 'customer'],
    ['Vikram Rao', 'vikram@example.com', 'pass123', 'professional', 0, 'customer'],
    ['Admin User', 'admin@example.com', 'admin', 'professional', 0, 'admin'],
    ['Support Agent', 'agent@example.com', 'agent', 'professional', 0, 'agent'],
  ];

  for (const [name, email, password, plan, solar, role] of users) {
    await run(
      `INSERT INTO USERS (name, email, password, plan_type, solar_enabled, role)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, password, plan, solar, role]
    );
  }
}

async function seedUsage() {
  const userIds = [1, 2, 3, 4, 5];
  const months = [
    '2025-01',
    '2025-02',
    '2025-03',
    '2025-04',
    '2025-05',
    '2025-06',
    '2025-07',
    '2025-08',
    '2025-09',
    '2025-10',
    '2025-11',
    '2025-12',
  ];

  for (const userId of userIds) {
    for (const month of months) {
      let total, peak, offPeak, solarGen, solarExp;

      if (userId === 1) {
        const base = 450;
        const variance = (months.indexOf(month) % 3) * 30;
        total = base + variance;
        peak = Math.round(total * 0.55);
        offPeak = total - peak;
        solarGen = 0;
        solarExp = 0;
      } else if (userId === 2) {
        const base = 230;
        const variance = (months.indexOf(month) % 2) * 20;
        total = base + variance;
        peak = Math.round(total * 0.65);
        offPeak = total - peak;
        solarGen = 0;
        solarExp = 0;
      } else if (userId === 3) {
        const base = 380;
        const variance = (months.indexOf(month) % 4) * 40;
        total = base + variance;
        peak = Math.round(total * 0.5);
        offPeak = total - peak;
        solarGen = 450 + (months.indexOf(month) % 3) * 30;
        solarExp = Math.round(solarGen * 0.35);
      } else if (userId === 4) {
        const base = 800;
        const variance = (months.indexOf(month) % 3) * 60;
        total = base + variance;
        peak = Math.round(total * 0.6);
        offPeak = total - peak;
        solarGen = 0;
        solarExp = 0;
      } else {
        const base = 190;
        const variance = (months.indexOf(month) % 2) * 25;
        total = base + variance;
        peak = Math.round(total * 0.55);
        offPeak = total - peak;
        solarGen = 0;
        solarExp = 0;
      }

      await run(
        `INSERT INTO USAGE (user_id, month, total_units, peak_units, off_peak_units, solar_generated, solar_exported)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, month, total, peak, offPeak, solarGen, solarExp]
      );
    }
  }
}

async function seedSupportTickets() {
  const examples = [
    {
      userId: 1,
      issue:
        'My January bill looks higher than usual. Can you explain the change?',
    },
    {
      userId: 3,
      issue:
        'I have solar but my export credits look low this month.',
    },
    {
      userId: 4,
      issue:
        'Large spike in usage this summer compared to last month.',
    },
  ];

  for (const ex of examples) {
    await run(
      `INSERT INTO SUPPORT_TICKETS (user_id, issue, status, ai_summary)
       VALUES (?, ?, 'open', 'This is a pre-seeded demo ticket. Use the dashboard to generate a fresh AI summary for new tickets.')`,
      [ex.userId, ex.issue]
    );
  }
}

module.exports = {
  initDb,
};


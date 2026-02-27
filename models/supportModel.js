const { all, get, run } = require('./db');

async function getTicketsForUser(userId) {
  return all(
    'SELECT * FROM SUPPORT_TICKETS WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  );
}

async function getAllTickets() {
  return all(
    'SELECT * FROM SUPPORT_TICKETS ORDER BY created_at DESC',
    []
  );
}

async function createTicket(userId, issue, status, aiSummary) {
  await run(
    `INSERT INTO SUPPORT_TICKETS (user_id, issue, status, ai_summary)
     VALUES (?, ?, ?, ?)`,
    [userId, issue, status, aiSummary]
  );
  const rows = await all(
    'SELECT * FROM SUPPORT_TICKETS WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    [userId]
  );
  return rows[0];
}

module.exports = {
  getTicketsForUser,
  getAllTickets,
  createTicket,
};


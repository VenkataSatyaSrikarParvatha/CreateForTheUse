const { all, get } = require('./db');

async function getUsageForUser(userId) {
  return all(
    'SELECT * FROM USAGE WHERE user_id = ? ORDER BY month ASC',
    [userId]
  );
}

async function getUsageForUserByMonth(userId, month) {
  return get(
    'SELECT * FROM USAGE WHERE user_id = ? AND month = ?',
    [userId, month]
  );
}

async function getRecentUsageMonths(userId, limit = 6) {
  return all(
    'SELECT * FROM USAGE WHERE user_id = ? ORDER BY month DESC LIMIT ?',
    [userId, limit]
  );
}

module.exports = {
  getUsageForUser,
  getUsageForUserByMonth,
  getRecentUsageMonths,
};


const { all, get, run } = require('./db');

async function getBillsForUser(userId) {
  return all(
    'SELECT * FROM BILLING WHERE user_id = ? ORDER BY month ASC',
    [userId]
  );
}

async function getBillForUserByMonth(userId, month) {
  return get(
    'SELECT * FROM BILLING WHERE user_id = ? AND month = ?',
    [userId, month]
  );
}

async function saveBill(userId, month, breakdown) {
  const existing = await getBillForUserByMonth(userId, month);
  if (existing) {
    await run(
      `UPDATE BILLING
       SET base_amount = ?, discount = ?, solar_credit = ?, final_amount = ?, carry_forward_credit = ?
       WHERE id = ?`,
      [
        breakdown.baseAmount,
        breakdown.discount,
        breakdown.solarCredit,
        breakdown.finalAmount,
        breakdown.carryForwardCredit || 0,
        existing.id,
      ]
    );
    return getBillForUserByMonth(userId, month);
  }

  await run(
    `INSERT INTO BILLING (user_id, month, base_amount, discount, solar_credit, final_amount, carry_forward_credit)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      month,
      breakdown.baseAmount,
      breakdown.discount,
      breakdown.solarCredit,
      breakdown.finalAmount,
      breakdown.carryForwardCredit || 0,
    ]
  );
  return getBillForUserByMonth(userId, month);
}

module.exports = {
  getBillsForUser,
  getBillForUserByMonth,
  saveBill,
};


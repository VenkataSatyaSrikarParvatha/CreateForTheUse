const express = require('express');
const router = express.Router();

const { getUserById } = require('../models/userModel');
const {
  getUsageForUserByMonth,
  getRecentUsageMonths,
} = require('../models/usageModel');
const {
  getBillsForUser,
  getBillForUserByMonth,
  saveBill,
} = require('../models/billingModel');
const { calculateBill } = require('../services/billingService');
const { buildBillExplanation } = require('../services/aiService');

router.get('/:userId/current', async (req, res, next) => {
  try {
    const { month } = req.query;
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const current =
      (month &&
        (await getUsageForUserByMonth(user.id, month))) ||
      usageHistory[0];
    if (!current) {
      return res.status(400).json({ error: 'No usage data for billing' });
    }

    const breakdown = calculateBill(
      user.plan_type,
      usageHistory,
      current
    );
    await saveBill(user.id, current.month, breakdown);

    const explanation = await buildBillExplanation(
      user.plan_type,
      usageHistory,
      current,
      breakdown
    );

    res.json({
      month: current.month,
      breakdown,
      explanation,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:userId/history', async (req, res, next) => {
  try {
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const bills = await getBillsForUser(user.id);
    res.json(bills);
  } catch (err) {
    next(err);
  }
});

router.get('/:userId/usage', async (req, res, next) => {
  try {
    const { limit } = req.query;
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const usage = await getRecentUsageMonths(
      user.id,
      limit ? parseInt(limit, 10) : 12
    );
    res.json(usage);
  } catch (err) {
    next(err);
  }
});

module.exports = router;


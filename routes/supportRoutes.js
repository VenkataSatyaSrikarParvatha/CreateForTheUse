const express = require('express');
const router = express.Router();

const { getUserById } = require('../models/userModel');
const {
  getTicketsForUser,
  createTicket,
} = require('../models/supportModel');
const {
  getRecentUsageMonths,
} = require('../models/usageModel');
const { calculateBill } = require('../services/billingService');
const { buildSupportSummary } = require('../services/aiService');

router.get('/:userId', async (req, res, next) => {
  try {
    const tickets = await getTicketsForUser(req.params.userId);
    res.json(tickets);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { userId, issue } = req.body;
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const latest = usageHistory[0];
    const bill = latest
      ? calculateBill(user.plan_type, usageHistory, latest)
      : null;

    const aiSummary = await buildSupportSummary(
      user,
      usageHistory,
      bill,
      issue
    );

    const ticket = await createTicket(
      user.id,
      issue,
      'open',
      aiSummary
    );
    res.status(201).json(ticket);
  } catch (err) {
    next(err);
  }
});

module.exports = router;


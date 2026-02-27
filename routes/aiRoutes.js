const express = require('express');
const router = express.Router();

const { getUserById } = require('../models/userModel');
const { getRecentUsageMonths } = require('../models/usageModel');
const { calculateBill } = require('../services/billingService');
const {
  buildSavingsTips,
  answerCustomerQuestion,
} = require('../services/aiService');

router.post('/savings-tips', async (req, res, next) => {
  try {
    const { userId } = req.body;
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const latest = usageHistory[0];
    const bill = latest
      ? calculateBill(user.plan_type, usageHistory, latest)
      : null;

    const tips = await buildSavingsTips(user, usageHistory, bill);
    res.json(tips);
  } catch (err) {
    next(err);
  }
});

router.post('/ask', async (req, res, next) => {
  try {
    const { userId, question } = req.body;
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const latest = usageHistory[0];
    const bill = latest
      ? calculateBill(user.plan_type, usageHistory, latest)
      : null;

    const answer = await answerCustomerQuestion(
      user,
      usageHistory,
      bill,
      question
    );
    res.json(answer);
  } catch (err) {
    next(err);
  }
});

module.exports = router;


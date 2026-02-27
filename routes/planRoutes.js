const express = require('express');
const router = express.Router();

const { getUserById } = require('../models/userModel');
const { getRecentUsageMonths } = require('../models/usageModel');
const {
  getPlansMetadata,
  recommendPlan,
  simulatePlans,
} = require('../services/planService');

router.get('/', (req, res) => {
  res.json(getPlansMetadata());
});

router.get('/recommendation/:userId', async (req, res, next) => {
  try {
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const rec = recommendPlan(usageHistory, !!user.solar_enabled);
    res.json(rec);
  } catch (err) {
    next(err);
  }
});

router.post('/simulate', async (req, res, next) => {
  try {
    const { userId, month } = req.body;
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const usageHistory = await getRecentUsageMonths(user.id, 6);
    const current =
      usageHistory.find((u) => u.month === month) || usageHistory[0];
    if (!current) {
      return res.status(400).json({ error: 'No usage data for simulation' });
    }

    const simulations = simulatePlans(usageHistory, current);
    res.json(simulations);
  } catch (err) {
    next(err);
  }
});

module.exports = router;


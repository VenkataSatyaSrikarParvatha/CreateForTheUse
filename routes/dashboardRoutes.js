const express = require('express');
const router = express.Router();

const { getUserById, getAllUsers } = require('../models/userModel');
const {
  getUsageForUser,
  getRecentUsageMonths,
} = require('../models/usageModel');
const { getBillsForUser } = require('../models/billingModel');
const { getAllTickets } = require('../models/supportModel');
const { calculateBill } = require('../services/billingService');
const {
  projectUsage,
  computeBudgetStatus,
  computeEfficiencyScore,
  detectAnomalies,
  computeSustainability,
  aggregateAdminMetrics,
} = require('../services/analyticsService');
const { buildAdminInsights } = require('../services/aiService');

router.get('/admin/summary', async (req, res, next) => {
  try {
    const users = await getAllUsers();

    const { all } = require('../models/db');
    const allUsage = await all('SELECT * FROM USAGE');
    const allBills = await all('SELECT * FROM BILLING');
    const tickets = await getAllTickets();

    const metrics = aggregateAdminMetrics(
      users,
      allUsage,
      allBills,
      tickets
    );
    const ai = await buildAdminInsights({ users: metrics, tickets });

    res.json({
      users: metrics,
      tickets,
      ai,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:userId/summary', async (req, res, next) => {
  try {
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const usageHistoryAsc = await getUsageForUser(user.id);
    const usageHistory = [...usageHistoryAsc].sort(
      (a, b) => (a.month < b.month ? 1 : -1)
    );

    const latestUsage = usageHistory[0];
    if (!latestUsage) {
      return res.json({
        user,
        current: null,
        projected: null,
        budget: null,
        efficiency: null,
        anomaly: null,
        sustainability: null,
      });
    }

    const recentUsage = usageHistory.slice(0, 6);

    const breakdown = calculateBill(
      user.plan_type,
      recentUsage,
      latestUsage
    );

    const today = new Date();
    const dayOfMonth = today.getDate();
    const daysInMonth = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0
    ).getDate();

    const projectedUsage = projectUsage(
      latestUsage,
      dayOfMonth,
      daysInMonth
    );
    const projectedBill =
      projectedUsage &&
      calculateBill(user.plan_type, recentUsage, {
        ...latestUsage,
        total_units: projectedUsage.projectedUnits,
        peak_units: Math.round(projectedUsage.projectedUnits * 0.55),
        off_peak_units:
          projectedUsage.projectedUnits -
          Math.round(projectedUsage.projectedUnits * 0.55),
      });

    const demoBudgetAmount = 3000;
    const budgetStatus = computeBudgetStatus(
      demoBudgetAmount,
      breakdown.finalAmount
    );

    const efficiency = computeEfficiencyScore(
      recentUsage,
      latestUsage,
      !!user.solar_enabled
    );
    const anomaly = detectAnomalies(recentUsage);
    const sustainability = computeSustainability(latestUsage);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        plan_type: user.plan_type,
        solar_enabled: !!user.solar_enabled,
      },
      current: {
        month: latestUsage.month,
        usage: latestUsage,
        bill: breakdown,
      },
      projected: projectedBill
        ? {
          projectedBill: projectedBill,
          sourceMonth: latestUsage.month,
        }
        : null,
      budget: budgetStatus,
      efficiency,
      anomaly,
      sustainability,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:userId/charts', async (req, res, next) => {
  try {
    const user = await getUserById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const usageAsc = await getUsageForUser(user.id);
    const usage = [...usageAsc].sort((a, b) =>
      a.month > b.month ? 1 : -1
    );
    const bills = await getBillsForUser(user.id);
    const billsByMonth = {};
    bills.forEach((b) => {
      billsByMonth[b.month] = b.final_amount;
    });
    const labels = usage.map((u) => u.month);
    const usageValues = usage.map((u) => u.total_units);
    const billValues = usage.map(
      (u) => billsByMonth[u.month] || null
    );
    res.json({
      labels,
      usageValues,
      billValues,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;


function projectUsage(currentUsage, dayOfMonth, daysInMonth) {
  if (!currentUsage || !dayOfMonth || !daysInMonth || dayOfMonth <= 0) {
    return null;
  }
  const projectedUnits =
    (currentUsage.total_units / dayOfMonth) * daysInMonth;
  return {
    projectedUnits,
  };
}

function computeBudgetStatus(budgetAmount, currentBillEstimate) {
  if (!budgetAmount || budgetAmount <= 0 || !currentBillEstimate) {
    return null;
  }

  const ratio = currentBillEstimate / budgetAmount;
  let level = 'ok';
  if (ratio >= 0.75 && ratio < 0.9) level = 'warning';
  else if (ratio >= 0.9 && ratio < 1) level = 'high';
  else if (ratio >= 1) level = 'over';

  return {
    budgetAmount,
    estimatedBill: currentBillEstimate,
    ratio,
    level,
  };
}

function computeEfficiencyScore(usageHistory, currentUsage, hasSolar) {
  let score = 50;

  if (!usageHistory || usageHistory.length === 0) {
    return {
      score,
      badge: 'Bronze',
    };
  }

  const last = currentUsage || usageHistory[0];
  const prev = usageHistory[1];

  if (prev) {
    const change =
      (last.total_units - prev.total_units) /
      Math.max(prev.total_units, 1);
    if (change < -0.1) score += 10;
    else if (change > 0.2) score -= 10;
  }

  const peakShare =
    last.total_units > 0
      ? last.peak_units / last.total_units
      : 0;
  if (peakShare < 0.4) score += 10;
  else if (peakShare > 0.6) score -= 10;

  if (hasSolar && last.solar_exported > 0) {
    score += 15;
  }

  score = Math.max(0, Math.min(100, score));

  let badge = 'Bronze';
  if (score >= 80) badge = 'Green Champion';
  else if (score >= 65) badge = 'Gold';
  else if (score >= 50) badge = 'Silver';

  return {
    score,
    badge,
  };
}

function detectAnomalies(usageHistory) {
  if (!usageHistory || usageHistory.length < 2) {
    return {
      hasAnomaly: false,
      changePercent: 0,
    };
  }

  const latest = usageHistory[0];
  const prev = usageHistory[1];
  const change =
    (latest.total_units - prev.total_units) /
    Math.max(prev.total_units, 1);

  return {
    hasAnomaly: Math.abs(change) > 0.3,
    changePercent: change * 100,
  };
}

function computeSustainability(currentUsage) {
  if (!currentUsage || currentUsage.solar_generated <= 0) {
    return {
      co2SavedKg: 0,
      treesEquivalent: 0,
    };
  }

  const co2SavedKg = currentUsage.solar_generated * 0.82;
  const treesEquivalent = co2SavedKg / 21;

  return {
    co2SavedKg,
    treesEquivalent,
  };
}

function aggregateAdminMetrics(users, allUsage, allBills, tickets) {
  const totalUsers = users.length;
  const planCounts = users.reduce((acc, u) => {
    acc[u.plan_type] = (acc[u.plan_type] || 0) + 1;
    return acc;
  }, {});

  const totalRevenue = allBills.reduce(
    (sum, b) => sum + (b.final_amount || 0),
    0
  );

  const openTickets = tickets.filter((t) => t.status !== 'closed')
    .length;

  const solarUsers = users.filter((u) => u.solar_enabled).length;

  const totalSolarExport = allUsage.reduce(
    (sum, u) => sum + (u.solar_exported || 0),
    0
  );

  return {
    totalUsers,
    planCounts,
    totalRevenue,
    openTickets,
    solarUsers,
    totalSolarExport,
  };
}

module.exports = {
  projectUsage,
  computeBudgetStatus,
  computeEfficiencyScore,
  detectAnomalies,
  computeSustainability,
  aggregateAdminMetrics,
};


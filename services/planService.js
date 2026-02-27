const { calculateBillForAllPlans } = require('./billingService');

function getPlansMetadata() {
  return [
    {
      id: 'home',
      name: 'Home Plan',
      description:
        'Simple slab-based pricing for households with predictable monthly usage.',
      idealFor: 'Low to medium household consumption without complex time-of-day patterns.',
    },
    {
      id: 'professional',
      name: 'Professional Plan',
      description:
        'Time-of-day pricing that rewards off-peak usage for small businesses and professionals.',
      idealFor: 'Users with significant peak/off-peak variation and predictable working hours.',
    },
    {
      id: 'green',
      name: 'Green Plan',
      description:
        'Incentivizes solar adoption with credits for exported energy and visibility into CO₂ savings.',
      idealFor: 'Solar-equipped homes and prosumers with regular export to the grid.',
    },
  ];
}

function recommendPlan(usageHistory, hasSolar) {
  if (!usageHistory || usageHistory.length === 0) {
    return {
      recommendedPlan: 'home',
      reason: 'No usage history yet. Starting with the simple Home plan is safest.',
    };
  }

  if (hasSolar) {
    return {
      recommendedPlan: 'green',
      reason:
        'You have solar generation and export. The Green plan maximizes credits for exported energy.',
    };
  }

  const last = usageHistory[0];
  const peakShare = last.peak_units / (last.total_units || 1);
  const avgUnits =
    usageHistory.reduce((sum, u) => sum + u.total_units, 0) /
    usageHistory.length;

  if (peakShare > 0.55 && avgUnits > 250) {
    return {
      recommendedPlan: 'professional',
      reason:
        'You use a large portion of energy during peak hours with consistent usage. The Professional plan can optimize peak/off-peak costs.',
    };
  }

  return {
    recommendedPlan: 'home',
    reason:
      'Your usage is moderate and not heavily peak-skewed. The Home plan with slab discounts fits your profile.',
  };
}

function simulatePlans(usageHistory, currentUsage) {
  const bills = calculateBillForAllPlans(usageHistory, currentUsage);
  return bills;
}

module.exports = {
  getPlansMetadata,
  recommendPlan,
  simulatePlans,
};


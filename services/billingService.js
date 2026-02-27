function calculateHomeBill(usageHistory, currentUsage) {
  const units = currentUsage.total_units;
  const baseAmount = units * 7;

  let discountRate = 0;
  if (units <= 400) discountRate = 0.05;
  else if (units <= 600) discountRate = 0.1;
  else if (units <= 800) discountRate = 0.15;

  const discount = baseAmount * discountRate;
  const finalAmount = baseAmount - discount;

  let fixedAmount = null;
  let fixedBand = null;
  if (usageHistory && usageHistory.length >= 6) {
    const avgUnits =
      usageHistory.reduce((sum, u) => sum + u.total_units, 0) /
      usageHistory.length;
    fixedAmount = avgUnits * 7;
    fixedBand = {
      min: fixedAmount * 0.9,
      max: fixedAmount * 1.1,
    };
  }

  return {
    planType: 'home',
    baseAmount,
    discount,
    solarCredit: 0,
    finalAmount,
    carryForwardCredit: 0,
    meta: {
      units,
      discountRate,
      fixedAmount,
      fixedBand,
    },
  };
}

function calculateProfessionalBill(currentUsage) {
  const peak = currentUsage.peak_units;
  const offPeak = currentUsage.off_peak_units;

  const baseAmount = peak * 7 + offPeak * 5;

  return {
    planType: 'professional',
    baseAmount,
    discount: 0,
    solarCredit: 0,
    finalAmount: baseAmount,
    carryForwardCredit: 0,
    meta: {
      peak,
      offPeak,
    },
  };
}

function calculateGreenBill(currentUsage) {
  const gridUnits = currentUsage.total_units;
  const solarExported = currentUsage.solar_exported;

  const gridCharge = gridUnits * 6;
  const solarCredit = solarExported * 5;

  let finalAmount = gridCharge - solarCredit;
  let carryForwardCredit = 0;

  if (finalAmount < 0) {
    carryForwardCredit = Math.abs(finalAmount);
    finalAmount = 0;
  }

  return {
    planType: 'green',
    baseAmount: gridCharge,
    discount: 0,
    solarCredit,
    finalAmount,
    carryForwardCredit,
    meta: {
      gridUnits,
      solarExported,
    },
  };
}

function calculateBill(planType, usageHistory, currentUsage) {
  if (planType === 'home') {
    return calculateHomeBill(usageHistory, currentUsage);
  }
  if (planType === 'professional') {
    return calculateProfessionalBill(currentUsage);
  }
  if (planType === 'green') {
    return calculateGreenBill(currentUsage);
  }
  throw new Error(`Unknown plan type: ${planType}`);
}

function calculateBillForAllPlans(usageHistory, currentUsage) {
  return {
    home: calculateHomeBill(usageHistory, currentUsage),
    professional: calculateProfessionalBill(currentUsage),
    green: calculateGreenBill(currentUsage),
  };
}

module.exports = {
  calculateBill,
  calculateBillForAllPlans,
};


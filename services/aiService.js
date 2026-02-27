const { generateJson } = require('./openaiClient');

function buildBillExplanationRuleBased(planType, usageHistory, currentUsage, breakdown) {
  const messages = [];
  const suggestions = [];

  const lastMonth = usageHistory && usageHistory[1];
  if (lastMonth) {
    const change =
      (currentUsage.total_units - lastMonth.total_units) /
      Math.max(lastMonth.total_units, 1);
    if (change > 0.2) {
      messages.push(
        `Your usage increased by approximately ${(change * 100).toFixed(
          1
        )}% compared to last month.`
      );
      suggestions.push(
        'Review recently added appliances or higher AC usage to understand the spike.'
      );
    } else if (change < -0.2) {
      messages.push(
        `Your usage decreased by approximately ${Math.abs(
          change * 100
        ).toFixed(1)}% compared to last month.`
      );
      suggestions.push(
        'You are on a good path. Try to maintain these habits to keep bills predictable.'
      );
    } else {
      messages.push('Your usage is broadly in line with last month.');
    }
  }

  const peakShare =
    currentUsage.total_units > 0
      ? currentUsage.peak_units / currentUsage.total_units
      : 0;
  if (peakShare > 0.5) {
    messages.push(
      'A significant share of your usage is during peak hours, which is more expensive.'
    );
    suggestions.push(
      'Shift flexible loads like washing machines or EV charging to off-peak hours where possible.'
    );
  } else {
    messages.push(
      'Your peak vs off-peak usage is relatively balanced, which helps control costs.'
    );
  }

  if (planType === 'home' && breakdown.discount > 0) {
    messages.push(
      `You received a slab discount of ₹${breakdown.discount.toFixed(2)} on the Home plan.`
    );
  }

  if (planType === 'green' && breakdown.solarCredit > 0) {
    messages.push(
      `You earned solar credits worth ₹${breakdown.solarCredit.toFixed(
        2
      )} by exporting energy back to the grid.`
    );
    suggestions.push(
      'If feasible, increase daytime solar exports to further reduce your net bill.'
    );
  }

  const summary = `This explanation is automatically generated from your visible usage and plan rules. It is advisory only and does not replace official billing.`;

  return {
    summary,
    messages,
    suggestions,
  };
}

function buildSupportSummaryRuleBased(user, usageHistory, currentBill, issueText) {
  const latestUsage = usageHistory && usageHistory[0];
  const contextLines = [];

  if (latestUsage) {
    contextLines.push(
      `Latest month usage: ${latestUsage.total_units} units (peak ${latestUsage.peak_units}, off-peak ${latestUsage.off_peak_units}).`
    );
  }

  if (currentBill) {
    contextLines.push(
      `Current bill estimate: ₹${currentBill.finalAmount.toFixed(2)} on the ${user.plan_type} plan.`
    );
  }

  const aiSummary = [
    `Customer: ${user.name} (${user.email}), plan: ${user.plan_type}.`,
    ...contextLines,
    `Customer issue: "${issueText}".`,
    'Suggested response structure:',
    '- Acknowledge the concern and confirm the billing month being discussed.',
    '- Briefly explain how the plan calculates the bill (rates, slabs, or solar credits).',
    '- Highlight any spikes or changes and potential drivers (e.g., peak usage, seasonal effects).',
    '- Offer practical tips to reduce the next bill (shift usage, manage peak appliances, optimize solar).',
    '- Reassure that the customer can request a detailed manual review if they still disagree.',
  ].join('\n');

  return aiSummary;
}

async function buildBillExplanation(planType, usageHistory, currentUsage, breakdown) {
  const ruleBased = buildBillExplanationRuleBased(
    planType,
    usageHistory,
    currentUsage,
    breakdown
  );

  const context = {
    planType,
    currentUsage,
    breakdown,
  };

  try {
    const json = await generateJson(
      'gpt-4o-mini',
      [
        'You are a billing explainer assistant for an energy company.',
        'The billing rules are already strictly applied in the backend. Do NOT change any numbers.',
        'Return ONLY JSON with this exact shape:',
        '{ "summary": string, "messages": string[], "suggestions": string[] }',
        'Keep it concise and easy to understand. Use the provided values only.',
      ].join(' '),
      JSON.stringify(context)
    );
    if (
      json &&
      typeof json.summary === 'string' &&
      Array.isArray(json.messages) &&
      Array.isArray(json.suggestions)
    ) {
      return {
        summary:
          json.summary +
          ' This explanation is advisory only and all bill values are computed by the billing engine.',
        messages: json.messages,
        suggestions: json.suggestions,
      };
    }
  } catch {
  }

  return ruleBased;
}

async function buildSupportSummary(user, usageHistory, currentBill, issueText) {
  const ruleBased = buildSupportSummaryRuleBased(
    user,
    usageHistory,
    currentBill,
    issueText
  );

  const context = {
    user: {
      name: user.name,
      email: user.email,
      plan_type: user.plan_type,
    },
    latestUsage: usageHistory && usageHistory[0],
    currentBill,
    issue: issueText,
  };

  try {
    const json = await generateJson(
      'gpt-4o-mini',
      [
        'You are a support copilot for an energy utility.',
        'Return ONLY JSON with this exact shape:',
        '{ "summary": string, "suggestedSteps": string[] }',
        'The summary should be 2-4 sentences. suggestedSteps should be 4-7 short bullets.',
      ].join(' '),
      JSON.stringify(context)
    );
    if (json && typeof json.summary === 'string') {
      const bullets = Array.isArray(json.suggestedSteps)
        ? json.suggestedSteps
        : [];
      return [
        `Customer: ${user.name} (${user.email}), plan: ${user.plan_type}.`,
        json.summary,
        'Suggested agent steps:',
        ...bullets.map((b) => `- ${b}`),
      ].join('\n');
    }
  } catch {
  }

  return ruleBased;
}

async function buildAdminInsights(metrics) {
  const context = {
    users: metrics.users,
    ticketsSample: metrics.tickets.slice(0, 10),
  };

  try {
    const json = await generateJson(
      'gpt-4o-mini',
      [
        'You are an analytics copilot for an energy utility admin.',
        'Return ONLY JSON with this exact shape:',
        '{ "summary": string, "recommendations": string[] }',
        'summary should be a short executive narrative. recommendations should be 3-5 concise action bullets.',
      ].join(' '),
      JSON.stringify(context)
    );
    if (
      json &&
      typeof json.summary === 'string' &&
      Array.isArray(json.recommendations)
    ) {
      return json;
    }
  } catch {
  }

  return {
    summary:
      'AI insights are unavailable. Review metrics manually to identify trends in revenue, plan mix, and support tickets.',
    recommendations: [
      'Monitor high-usage Home customers for potential migration to Professional or Green plans.',
      'Track open tickets by topic to improve self-service knowledge base content.',
      'Highlight Green plan adoption in sustainability communications.',
    ],
  };
}

async function buildSavingsTips(user, usageHistory, currentBill) {
  const context = {
    user: {
      name: user.name,
      plan_type: user.plan_type,
      solar_enabled: !!user.solar_enabled,
    },
    latestUsage: usageHistory && usageHistory[0],
    currentBill,
  };

  try {
    const json = await generateJson(
      'gpt-4o-mini',
      [
        'You are an energy savings coach.',
        'Return ONLY JSON with this exact shape:',
        '{ "summary": string, "quickWins": string[] }',
        'quickWins should be 3-6 highly practical actions tailored to the user usage profile.',
      ].join(' '),
      JSON.stringify(context)
    );
    if (
      json &&
      typeof json.summary === 'string' &&
      Array.isArray(json.quickWins)
    ) {
      return json;
    }
  } catch {
  }

  return {
    summary:
      'Focus on shifting flexible loads to off-peak hours and turning off idle appliances. Even small changes repeated every day can reduce your next bill.',
    quickWins: [
      'Move washing machine or dishwasher cycles to off-peak times whenever possible.',
      'Check for devices left on standby (TVs, routers, chargers) and turn them off overnight.',
      'If you have solar, schedule heavy usage for sunny daytime hours to maximize self-consumption.',
    ],
  };
}

async function answerCustomerQuestion(
  user,
  usageHistory,
  currentBill,
  question
) {
  const context = {
    user: {
      name: user.name,
      plan_type: user.plan_type,
      solar_enabled: !!user.solar_enabled,
    },
    latestUsage: usageHistory && usageHistory[0],
    currentBill,
    question,
  };

  try {
    const json = await generateJson(
      'gpt-4o-mini',
      [
        'You are a customer-facing assistant for an energy utility.',
        'Answer questions briefly and clearly, focused on billing logic, plans, and savings.',
        'Do not give legal, contractual, or financial advice.',
        'Return ONLY JSON with this exact shape:',
        '{ "answer": string }',
      ].join(' '),
      JSON.stringify(context)
    );
    if (json && typeof json.answer === 'string') {
      return json;
    }
  } catch {
  }

  return {
    answer:
      'I could not generate a detailed answer right now. Please review your dashboard cards for bill breakdown, anomalies, and savings suggestions, or open a support ticket for a human review.',
  };
}

module.exports = {
  buildBillExplanation,
  buildSupportSummary,
  buildAdminInsights,
  buildSavingsTips,
  answerCustomerQuestion,
};


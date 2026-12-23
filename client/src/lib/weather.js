/** Spending weather for the dashboard band. Presentation only. */

export const WEATHER_IMAGES = {
  clear: '/weather/clear.webp',
  cloudy: '/weather/cloudy.webp',
  rain: '/weather/rain.webp',
};

export function spentRatio(spentToday, dailyLimit) {
  const spent = Number(spentToday) || 0;
  const limit = Number(dailyLimit) || 0;
  if (limit <= 0) return spent > 0 ? 1.01 : 1;
  return spent / limit;
}

export function weatherFromPlan(plan) {
  if (!plan) {
    return {
      state: 'neutral',
      label: 'Set a monthly budget',
      detail: 'A budget turns the rest of this month into a daily allowance.',
    };
  }
  const ratio = spentRatio(plan.spentToday, plan.dailyLimit);
  if (ratio > 1) {
    return { state: 'rain', label: "Over today's limit", detail: 'Today’s allowance is used up.' };
  }
  if (ratio >= 0.75) {
    return { state: 'cloudy', label: "Almost at today's limit", detail: 'Most of today’s allowance is already spent.' };
  }
  return { state: 'clear', label: 'On track', detail: 'Today’s spending is within the allowance.' };
}

/**
 * Daily spending horizon state calculation (presentation only).
 * Always guards against zero daily allowance and never divides by zero.
 */

export function spentRatio(spentToday, dailyLimit) {
  const spent = Math.max(0, Number(spentToday) || 0);
  const limit = Math.max(0, Number(dailyLimit) || 0);
  if (limit <= 0) return spent > 0 ? 1.1 : 1;
  return spent / limit;
}

export function computeHorizonState(plan, budget, previewExtra = 0) {
  const extra = Math.max(0, Number(previewExtra) || 0);

  if (!plan) {
    return {
      state: 'neutral',
      label: 'No budget yet',
      detail: 'Set a monthly budget to see your daily allowance.',
      isOver: false,
      isZeroAllowance: false,
      isPreview: false,
      extra: 0,
      dailyLimit: 0,
      spentToday: 0,
      remainingToday: 0,
      overspent: 0,
      tomorrowLimit: 0,
      monthRemaining: budget ? Number(budget.remaining ?? 0) : null,
      ratio: 0,
    };
  }

  const dailyLimit = Math.max(0, Number(plan.dailyLimit) || 0);
  const baseSpent = Math.max(0, Number(plan.spentToday) || 0);
  const baseLeftover = Math.max(0, Number(plan.leftover) || 0);
  const spentToday = baseSpent + extra;
  const remainingToday = Math.max(0, baseLeftover - extra);
  const overspent = Math.max(0, spentToday - dailyLimit);
  const daysLeft = Math.max(1, Number(plan.daysLeft) || 1);
  const baseTomorrow = Math.max(0, Number(plan.tomorrowLimit) || 0);
  const tomorrowLimit = daysLeft > 1 ? Math.max(0, baseTomorrow - extra / (daysLeft - 1)) : 0;
  const monthRemaining = budget ? Number(budget.remaining ?? 0) - extra : null;
  const isZeroAllowance = dailyLimit <= 0;
  const ratio = spentRatio(spentToday, dailyLimit);

  let state = 'calm';
  let label = 'On track';
  let isOver = false;

  if (isZeroAllowance) {
    if (spentToday > 0) {
      state = 'over';
      label = "Over today's limit";
      isOver = true;
    } else {
      state = 'near';
      label = "Almost at today's limit";
      isOver = false;
    }
  } else if (spentToday > dailyLimit) {
    state = 'over';
    label = "Over today's limit";
    isOver = true;
  } else if (ratio >= 0.75) {
    state = 'near';
    label = "Almost at today's limit";
  }

  return {
    state,
    label,
    detail: isZeroAllowance && !isOver ? "Today's allowance is $0.00." : '',
    isOver,
    isZeroAllowance,
    isPreview: extra > 0,
    extra,
    dailyLimit,
    spentToday,
    remainingToday,
    overspent,
    tomorrowLimit,
    monthRemaining,
    ratio,
  };
}

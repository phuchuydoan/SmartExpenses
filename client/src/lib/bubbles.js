/**
 * Pure presentation helpers for monthly spending bubbles.
 * Caps visible bubbles at 8 + "Other" and computes radii whose area is proportional to spending.
 */

export const MAX_NAMED_BUBBLES = 8;

/**
 * Merges monthly category spending (from /api/analytics) with monthly budget limits
 * (from /api/dashboard), keeps only categories with spending > 0, and groups
 * anything beyond the top 8 into a single "Other" bubble.
 */
export function buildBubbleItems(analyticsCategories = [], budgetCategories = []) {
  const budgetByCat = new Map();
  for (const b of budgetCategories ?? []) {
    if (b.categoryId != null) budgetByCat.set(b.categoryId, b);
  }

  const raw = [];
  const seen = new Set();

  for (const c of analyticsCategories ?? []) {
    const spent = Math.max(0, Number(c.amount ?? c.spent) || 0);
    if (spent <= 0) continue;
    const b = c.categoryId != null ? budgetByCat.get(c.categoryId) : null;
    const budget = b ? Math.max(0, Number(b.limit) || 0) : null;
    const remaining = budget !== null ? budget - spent : null;
    const overBudget = budget !== null && spent > budget;
    if (c.categoryId != null) seen.add(c.categoryId);
    raw.push({
      id: c.categoryId != null ? `cat-${c.categoryId}` : `uncat-${c.name}`,
      categoryId: c.categoryId ?? null,
      name: c.name || 'Uncategorised',
      spent,
      budget,
      remaining,
      overBudget,
      isOther: false,
      count: 1,
    });
  }

  // Fallback while /analytics is loading or if a budgeted category has spending not yet in analytics
  for (const b of budgetCategories ?? []) {
    if (b.categoryId != null && seen.has(b.categoryId)) continue;
    const spent = Math.max(0, Number(b.spent) || 0);
    if (spent <= 0) continue;
    const budget = Math.max(0, Number(b.limit) || 0);
    const remaining = budget - spent;
    raw.push({
      id: `cat-${b.categoryId}`,
      categoryId: b.categoryId,
      name: b.name ?? b.category?.name ?? 'Category',
      spent,
      budget,
      remaining,
      overBudget: spent > budget,
      isOther: false,
      count: 1,
    });
  }

  raw.sort((a, b) => b.spent - a.spent);
  const totalSpent = raw.reduce((sum, item) => sum + item.spent, 0);

  if (raw.length <= MAX_NAMED_BUBBLES) {
    return {
      items: raw.map((item, idx) => ({
        ...item,
        share: totalSpent > 0 ? item.spent / totalSpent : 0,
        tone: idx % 2 === 0 ? 'teal' : 'sky',
      })),
      totalSpent,
    };
  }

  const top = raw.slice(0, MAX_NAMED_BUBBLES);
  const rest = raw.slice(MAX_NAMED_BUBBLES);
  const otherSpent = rest.reduce((s, r) => s + r.spent, 0);
  const budgetedRest = rest.filter((r) => r.budget !== null);
  const otherBudget =
    budgetedRest.length > 0 ? budgetedRest.reduce((s, r) => s + r.budget, 0) : null;
  const otherRemaining = otherBudget !== null ? otherBudget - otherSpent : null;
  const otherOver =
    rest.some((r) => r.overBudget) || (otherBudget !== null && otherSpent > otherBudget);

  const combined = [
    ...top,
    {
      id: 'other',
      categoryId: null,
      name: 'Other',
      spent: otherSpent,
      budget: otherBudget,
      remaining: otherRemaining,
      overBudget: otherOver,
      isOther: true,
      count: rest.length,
    },
  ];

  return {
    items: combined.map((item, idx) => ({
      ...item,
      share: totalSpent > 0 ? item.spent / totalSpent : 0,
      tone: idx % 2 === 0 ? 'teal' : 'sky',
    })),
    totalSpent,
  };
}

/**
 * Computes bubble radii such that area (pi * r^2) is proportional to spending,
 * scaled to fit comfortably inside width x height with >= 52px diameter for touch targets.
 */
export function layoutRadii(items, width, height) {
  if (!items.length || width <= 0 || height <= 0) return [];
  const totalSpent = items.reduce((s, i) => s + i.spent, 0);
  if (totalSpent <= 0) return items.map((i) => ({ ...i, r: 34 }));

  const compact = width < 480;
  const minR = compact ? 26 : 30; // >= 52px diameter so every bubble exceeds 44px touch target
  const maxR = Math.min(width * (compact ? 0.21 : 0.16), height * 0.34, compact ? 66 : 84);

  // Target total bubble area ~36% of canvas so bubbles float freely without crowding or overlap
  const targetArea = width * height * (items.length <= 2 ? 0.22 : items.length <= 4 ? 0.3 : 0.36);
  const k = Math.sqrt(targetArea / (Math.PI * totalSpent));

  // Scale uniformly if largest bubble exceeds maxR to preserve exact area ratios wherever possible
  const rawMax = k * Math.sqrt(Math.max(...items.map((i) => i.spent)));
  const scale = rawMax > maxR ? maxR / rawMax : 1;

  return items.map((item) => {
    const r = Math.max(minR, Math.min(maxR, k * scale * Math.sqrt(item.spent)));
    return { ...item, r: Number(r.toFixed(1)) };
  });
}

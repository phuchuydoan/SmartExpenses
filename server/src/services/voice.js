// Turns a spoken sentence ("ăn phở 50 nghìn", "coffee 4 dollars yesterday") into a
// transaction draft the user reviews before saving. Pure rules, no AI: it is instant,
// works without a Gemini key or quota, and every case is unit tested.
import { addDays } from '../lib/dates.js';

// Word boundaries that understand Vietnamese letters (\b does not: "phở" has no \b after "ở").
const L = '\\p{L}\\p{N}';
const words = (list) => new RegExp(`(?<![${L}])(?:${list.join('|')})(?![${L}])`, 'iu');

// ---------- amount

const MULTIPLIERS = {
  k: 1e3, nghìn: 1e3, ngàn: 1e3, nghin: 1e3, ngan: 1e3, thousand: 1e3, grand: 1e3,
  triệu: 1e6, trieu: 1e6, tr: 1e6, củ: 1e6, million: 1e6, mil: 1e6, m: 1e6,
  tỷ: 1e9, tỉ: 1e9, ty: 1e9, billion: 1e9, bn: 1e9,
};
const CURRENCY_WORDS = new Set(['đồng', 'dong', 'đ', 'vnd', 'vnđ', 'dollar', 'dollars', 'buck', 'bucks', 'usd', 'euro', 'euros', 'eur', 'pound', 'pounds', 'yen', 'won', 'rupee', 'rupees']);
const CURRENCY_SYMBOLS = new Set(['$', '€', '£', '₫']);
const HALF = new Set(['rưỡi', 'ruoi']);

// Spoken numbers, for when the recogniser writes words instead of digits.
const DIGIT_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9, mười: 10,
};
const TENS = new Set(['mươi']); // "hai mươi" = 20
const SCALE_WORDS = { trăm: 100, hundred: 100, chục: 10 };
const FILLER_NUMBER_WORDS = new Set(['linh', 'lẻ', 'and']); // "một trăm linh năm" = 105

/**
 * Reads a written number. A separator followed by exactly three digits groups
 * thousands ("50.000", "1,200"); otherwise it is the decimal point ("12.50", "1,5").
 */
export function readNumber(raw) {
  const groups = raw.split(/[.,]/);
  if (groups.length === 1) return Number(raw);
  const last = groups[groups.length - 1];
  if (last.length === 3) return Number(groups.join(''));
  return Number(`${groups.slice(0, -1).join('')}.${last}`);
}

/** Splits the sentence into numbers, words and currency symbols, keeping their positions. */
function tokenize(text) {
  return [...text.matchAll(/[$€£₫]|\d+(?:[.,]\d+)*|[\p{L}]+/gu)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
}

const isWordNumber = (t) => t in DIGIT_WORDS || TENS.has(t) || t in SCALE_WORDS;

/** Reads a run of number words starting at i ("hai trăm năm mươi" = 250). */
function readWordNumber(tokens, i) {
  let hundreds = 0;
  let small = 0;
  let structural = false; // contains mươi / trăm / hundred, so it is clearly a number
  let j = i;
  for (; j < tokens.length; j += 1) {
    const t = tokens[j].text;
    if (t in DIGIT_WORDS) small += DIGIT_WORDS[t];
    else if (TENS.has(t)) { small = (small || 1) * 10; structural = true; }
    else if (t === 'chục') { small = (small || 1) * 10; structural = true; }
    else if (t in SCALE_WORDS) { hundreds += (small || 1) * SCALE_WORDS[t]; small = 0; structural = true; }
    else if (FILLER_NUMBER_WORDS.has(t) && j > i && j + 1 < tokens.length && isWordNumber(tokens[j + 1].text)) continue;
    else break;
  }
  return { value: hundreds + small, next: j, structural };
}

/** Reads one amount starting at token i, or null. */
function readAmountAt(tokens, i, currency) {
  let start = tokens[i].start;
  let j = i;
  let strong = false; // has a unit, currency or is spelled out: clearly a price

  if (CURRENCY_SYMBOLS.has(tokens[j].text)) {
    if (!/^\d/.test(tokens[j + 1]?.text ?? '')) return null;
    strong = true;
    j += 1;
  }

  let value;
  const first = tokens[j].text;
  if (/^\d/.test(first)) {
    value = readNumber(first);
    j += 1;
    // "2 trăm", "5 chục", "3 hundred"
    if (tokens[j] && tokens[j].text in SCALE_WORDS) { value *= SCALE_WORDS[tokens[j].text]; strong = true; j += 1; }
  } else if (isWordNumber(first)) {
    const read = readWordNumber(tokens, j);
    // A lone word like "năm" (also "year") or "ba" only counts when a unit follows.
    const unitNext = tokens[read.next] && (tokens[read.next].text in MULTIPLIERS || CURRENCY_WORDS.has(tokens[read.next].text));
    if (!read.structural && !unitNext) return null;
    value = read.value;
    strong = true;
    j = read.next;
  } else {
    return null;
  }
  if (!Number.isFinite(value)) return null;

  // "rưỡi" right after hundreds: "2 trăm rưỡi" = 250
  if (tokens[j] && HALF.has(tokens[j].text) && value % 100 === 0 && value > 0) { value += 50; j += 1; }

  let multiplier = 1;
  if (tokens[j] && tokens[j].text in MULTIPLIERS) {
    multiplier = MULTIPLIERS[tokens[j].text];
    value *= multiplier;
    strong = true;
    j += 1;
    if (tokens[j] && HALF.has(tokens[j].text)) { value += multiplier / 2; j += 1; } // "1 triệu rưỡi"
    else if (multiplier >= 1e6 && tokens[j] && /^\d{1,3}$/.test(tokens[j].text)) {
      // "1 triệu 2" = 1,200,000; "1 triệu 250 nghìn" = 1,250,000; "1tr25" = 1,250,000
      const tail = tokens[j].text;
      const unit = tokens[j + 1]?.text;
      if (unit && MULTIPLIERS[unit] === 1e3) { value += Number(tail) * 1e3; j += 2; }
      else if (unit === 'trăm') { value += Number(tail) * (multiplier / 10); j += 2; }
      else { value += Number(tail) * (multiplier / 10 ** tail.length); j += 1; }
    }
  }

  let explicitCurrency = strong && CURRENCY_SYMBOLS.has(tokens[i].text);
  if (tokens[j] && CURRENCY_WORDS.has(tokens[j].text)) { strong = true; explicitCurrency = true; j += 1; }

  // In VND nobody says the thousands: "phở 50" or "hai trăm" means 50,000 / 200,000.
  if (currency === 'VND' && multiplier === 1 && !explicitCurrency && value < 1000) value *= 1000;

  return { value, strong, start, end: tokens[j - 1].end, next: j };
}

/** The amount in a sentence: the first one with a unit or currency, else the last plain number. */
export function findAmount(text, currency = 'USD') {
  const tokens = tokenize(text.toLowerCase());
  const found = [];
  for (let i = 0; i < tokens.length; ) {
    const amount = readAmountAt(tokens, i, currency);
    if (amount) { found.push(amount); i = amount.next; } else i += 1;
  }
  const pick = found.find((a) => a.strong) ?? found[found.length - 1];
  if (!pick || !(pick.value > 0)) return null;
  const value = Math.round(pick.value * 100) / 100;
  if (value > 9_999_999_999.99) return null;
  return { value, start: pick.start, end: pick.end };
}

// ---------- date

const DATE_PHRASES = [
  [words(['hôm kia', 'day before yesterday']), -2],
  [words(['hôm qua', 'tối qua', 'trưa qua', 'sáng qua', 'yesterday', 'last night']), -1],
  [words(['hôm nay', 'sáng nay', 'trưa nay', 'chiều nay', 'tối nay', 'today', 'this morning', 'this afternoon', 'tonight']), 0],
];

// ---------- type and category

// Each topic: words that reveal it, and how a category for it is usually named.
// Checked in order, so "tiền nước" (water bill) wins over "nước" (a drink).
const TOPICS = [
  // income
  { kind: 'income', says: ['lương', 'salary', 'paycheck', 'payroll', 'wages?'], category: /salary|lương|wage|pay/i },
  { kind: 'income', says: ['tiền tiêu vặt', 'phụ cấp', 'trợ cấp', '(?:bố|mẹ|ba|má|bố mẹ|ba mẹ) cho', 'allowance', 'pocket money'], category: /allowance|phụ cấp|trợ cấp|tiêu vặt/i },
  { kind: 'income', says: ['freelance', 'làm thêm', 'part[- ]?time', 'side job', 'gig'], category: /freelance|part|làm thêm/i },
  { kind: 'income', says: ['thưởng', 'bonus', 'hoàn tiền', 'refund', 'cashback', 'tiền lãi', 'interest', 'bán', 'sold', 'được tặng', 'thu nhập', 'nhận', 'received', 'earned', 'income', 'got paid'], category: /other income|thu nhập khác|other|khác|bonus|thưởng/i },
  // expenses
  { kind: 'expense', says: ['tiền nhà', 'thuê nhà', 'tiền phòng', 'tiền trọ', 'rent'], category: /hous|rent|nhà|home/i },
  { kind: 'expense', says: ['tiền điện', 'tiền nước', 'hóa đơn', 'hoá đơn', 'điện', 'internet', 'wifi', 'tiền mạng', 'cước', 'điện thoại', 'electricity', 'water bill', 'phone bill', 'utilities', 'bills?'], category: /bill|utilit|hóa đơn|hoá đơn|điện/i },
  { kind: 'expense', says: ['xăng', 'grab', 'gojek', 'taxi', 'xe ôm', 'xe buýt', 'buýt', 'gửi xe', 'vé xe', 'rửa xe', 'sửa xe', 'tàu', 'máy bay', 'uber', 'bus', 'fuel', 'gas', 'parking', 'train', 'flight', 'metro', 'subway', 'toll'], category: /transport|travel|đi lại|di chuyển|xe|car/i },
  { kind: 'expense', says: ['học phí', 'khóa học', 'khoá học', 'sách', 'vở', 'bút', 'tuition', 'books?', 'course', 'class', 'school', 'notebook', 'stationery'], category: /educat|học|book|school|study/i },
  { kind: 'expense', says: ['thuốc', 'bệnh viện', 'khám', 'nha sĩ', 'gym', 'medicine', 'pharmacy', 'doctor', 'hospital', 'dentist', 'clinic'], category: /health|sức khỏe|sức khoẻ|medic|y tế/i },
  { kind: 'expense', says: ['xem phim', 'phim', 'rạp', 'game', 'karaoke', 'netflix', 'spotify', 'youtube', 'movies?', 'cinema', 'concert', 'games?'], category: /entertain|giải trí|fun|game/i },
  { kind: 'expense', says: ['cắt tóc', 'gội đầu', 'mỹ phẩm', 'haircut', 'cosmetics', 'toiletries'], category: /personal|cá nhân/i },
  { kind: 'expense', says: ['quần áo', 'áo', 'quần', 'giày', 'dép', 'túi', 'shopee', 'lazada', 'tiki', 'mua sắm', 'clothes', 'shirt', 'shoes', 'shopping', 'amazon'], category: /shop|mua sắm|cloth|quần áo/i },
  { kind: 'expense', says: ['ăn', 'uống', 'phở', 'bún', 'cơm', 'bánh mì', 'bánh', 'cà phê', 'cafe', 'cafe', 'trà sữa', 'trà', 'nước', 'nhậu', 'bia', 'lẩu', 'đi chợ', 'chợ', 'siêu thị', 'food', 'lunch', 'dinner', 'breakfast', 'coffee', 'tea', 'drinks?', 'snacks?', 'restaurant', 'groceries', 'grocery', 'meal', 'pizza', 'burger', 'beer', 'pho'], category: /food|drink|ăn|uống|dining|grocer|meal|restaurant|cafe|coffee/i },
].map((t) => ({ ...t, pattern: words(t.says) }));

const STOP_WORDS = new Set(['and', 'other', 'khác', 'the', 'for', 'của', 'các']);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Picks the user's category: one named in full ("pet care 100k" -> their "Pet care"),
 * else one that fits the topic ("phở" -> "Food & Drinks" or their own "Ăn uống"),
 * else one sharing a longer word with the sentence ("shopping" -> "Online shopping").
 */
function pickCategory(text, categories, topic) {
  const named = categories.find((c) => words([escape(c.name.toLowerCase())]).test(text));
  if (named) return named;
  const fits = topic && categories.find((c) => topic.category.test(c.name));
  if (fits) return fits;
  return categories.find((c) =>
    c.name
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
      .some((w) => words([escape(w)]).test(text)),
  );
}

// ---------- description

const LEADING = words(['tôi', 'mình', 'tao', 'em', 'i', 'i spent', 'i paid', 'spent', 'paid', 'on', 'for']);
const AROUND_AMOUNT = words(['hết', 'mất', 'tốn', 'giá', 'là', 'khoảng', 'for', 'about', 'around', 'cost', 'costs', 'was', 'of']);

function describe(text, cut) {
  let rest = text;
  // Remove from the end so earlier positions stay valid.
  for (const [start, end] of [...cut].sort((a, b) => b[0] - a[0])) rest = `${rest.slice(0, start)} ${rest.slice(end)}`;
  rest = rest.replace(/\s+/g, ' ').trim();
  // Drop filler left dangling at either end ("ăn phở hết" -> "ăn phở").
  for (let changed = true; changed; ) {
    const before = rest;
    rest = rest.replace(new RegExp(`^(?:${LEADING.source})\\s*`, 'iu'), '');
    rest = rest.replace(new RegExp(`\\s*(?:${AROUND_AMOUNT.source})$`, 'iu'), '');
    rest = rest.replace(/^[\s,.;:!?-]+|[\s,.;:!?-]+$/g, '');
    changed = rest !== before;
  }
  return rest ? rest[0].toLocaleUpperCase() + rest.slice(1, 255) : '';
}

/**
 * Builds a draft transaction from what the user said.
 * `categories` are the user's own ({ id, name, kind }); `today` is their local date.
 * Every field may come back empty: the form shows the draft for review, it never saves it.
 */
export function parseSpokenTransaction(spoken, { categories = [], today, currency = 'USD' }) {
  const text = spoken.normalize('NFC').trim();
  const lower = text.toLowerCase();
  const cut = [];

  const amount = findAmount(text, currency);
  if (amount) {
    let { start } = amount;
    // "ăn phở hết 50 nghìn": the "hết" before the amount goes too.
    const before = lower.slice(0, start).match(new RegExp(`(?:${AROUND_AMOUNT.source})\\s*$`, 'iu'));
    if (before) start -= before[0].length;
    cut.push([start, amount.end]);
  }

  let date = today;
  for (const [pattern, offset] of DATE_PHRASES) {
    const m = lower.match(pattern);
    if (m) {
      date = addDays(today, offset);
      cut.push([m.index, m.index + m[0].length]);
      break;
    }
  }

  const topic = TOPICS.find((t) => t.pattern.test(lower));
  const type = topic?.kind === 'income' ? 'income' : 'expense';
  const category = pickCategory(lower, categories.filter((c) => c.kind === type), topic);

  return {
    type,
    amount: amount?.value ?? null,
    categoryId: category?.id ?? null,
    description: describe(text, cut),
    date,
  };
}

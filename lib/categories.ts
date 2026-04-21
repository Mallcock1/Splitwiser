// Splitwise's exported categories look like "Food and drink - Groceries" or just "Utilities".
// We look up the longest matching substring for a consistent emoji + color.

type CatDef = { match: string; emoji: string; bg: string };

const DEFS: CatDef[] = [
  { match: "groceries",       emoji: "🛒", bg: "#fff2cc" },
  { match: "dining",          emoji: "🍽️", bg: "#ffe0c2" },
  { match: "restaurant",      emoji: "🍽️", bg: "#ffe0c2" },
  { match: "food and drink",  emoji: "🍔", bg: "#ffe0c2" },
  { match: "food",            emoji: "🍔", bg: "#ffe0c2" },
  { match: "drink",           emoji: "🍺", bg: "#ffe0c2" },
  { match: "electricity",     emoji: "⚡", bg: "#fff8c2" },
  { match: "gas",             emoji: "⛽", bg: "#ffd6d6" },
  { match: "water",           emoji: "💧", bg: "#d6ecff" },
  { match: "internet",        emoji: "🌐", bg: "#d6ecff" },
  { match: "phone",           emoji: "📱", bg: "#d6ecff" },
  { match: "tv",              emoji: "📺", bg: "#d6ecff" },
  { match: "utilities",       emoji: "💡", bg: "#fff8c2" },
  { match: "rent",            emoji: "🏠", bg: "#e2d6ff" },
  { match: "mortgage",        emoji: "🏡", bg: "#e2d6ff" },
  { match: "home",            emoji: "🏠", bg: "#e2d6ff" },
  { match: "furniture",       emoji: "🛋️", bg: "#e2d6ff" },
  { match: "maintenance",     emoji: "🧰", bg: "#e2d6ff" },
  { match: "transportation",  emoji: "🚗", bg: "#d6f5e0" },
  { match: "parking",         emoji: "🅿️", bg: "#d6f5e0" },
  { match: "taxi",            emoji: "🚕", bg: "#d6f5e0" },
  { match: "bus",             emoji: "🚌", bg: "#d6f5e0" },
  { match: "train",           emoji: "🚆", bg: "#d6f5e0" },
  { match: "flight",          emoji: "✈️", bg: "#d6ecff" },
  { match: "travel",          emoji: "✈️", bg: "#d6ecff" },
  { match: "hotel",           emoji: "🏨", bg: "#d6ecff" },
  { match: "entertainment",   emoji: "🎬", bg: "#ffd6f2" },
  { match: "movie",           emoji: "🎬", bg: "#ffd6f2" },
  { match: "games",           emoji: "🎮", bg: "#ffd6f2" },
  { match: "music",           emoji: "🎵", bg: "#ffd6f2" },
  { match: "medical",         emoji: "⚕️", bg: "#ffd6d6" },
  { match: "health",          emoji: "🩺", bg: "#ffd6d6" },
  { match: "pharmacy",        emoji: "💊", bg: "#ffd6d6" },
  { match: "shopping",        emoji: "🛍️", bg: "#fde2f3" },
  { match: "clothing",        emoji: "👕", bg: "#fde2f3" },
  { match: "gift",            emoji: "🎁", bg: "#fde2f3" },
  { match: "education",       emoji: "🎓", bg: "#d6ecff" },
  { match: "pets",            emoji: "🐾", bg: "#fff2cc" },
  { match: "insurance",       emoji: "🛡️", bg: "#e9eef0" },
  { match: "tax",             emoji: "🧾", bg: "#e9eef0" },
  { match: "general",         emoji: "📌", bg: "#e9eef0" },
  { match: "other",           emoji: "📌", bg: "#e9eef0" },
];

// Curated, user-facing list for the category picker. These are the names the UI suggests;
// users can still type anything they like.
export type CategoryOption = { name: string; emoji: string; bg: string };

export const CATEGORY_OPTIONS: CategoryOption[] = [
  { name: "Groceries",      emoji: "🛒", bg: "#fff2cc" },
  { name: "Dining out",     emoji: "🍽️", bg: "#ffe0c2" },
  { name: "Food & drink",   emoji: "🍔", bg: "#ffe0c2" },
  { name: "Drinks",         emoji: "🍺", bg: "#ffe0c2" },
  { name: "Utilities",      emoji: "💡", bg: "#fff8c2" },
  { name: "Electricity",    emoji: "⚡", bg: "#fff8c2" },
  { name: "Water",          emoji: "💧", bg: "#d6ecff" },
  { name: "Internet",       emoji: "🌐", bg: "#d6ecff" },
  { name: "Phone",          emoji: "📱", bg: "#d6ecff" },
  { name: "TV",             emoji: "📺", bg: "#d6ecff" },
  { name: "Rent",           emoji: "🏠", bg: "#e2d6ff" },
  { name: "Mortgage",       emoji: "🏡", bg: "#e2d6ff" },
  { name: "Furniture",      emoji: "🛋️", bg: "#e2d6ff" },
  { name: "Maintenance",    emoji: "🧰", bg: "#e2d6ff" },
  { name: "Transportation", emoji: "🚗", bg: "#d6f5e0" },
  { name: "Fuel",           emoji: "⛽", bg: "#ffd6d6" },
  { name: "Parking",        emoji: "🅿️", bg: "#d6f5e0" },
  { name: "Taxi",           emoji: "🚕", bg: "#d6f5e0" },
  { name: "Bus/train",      emoji: "🚆", bg: "#d6f5e0" },
  { name: "Flight",         emoji: "✈️", bg: "#d6ecff" },
  { name: "Travel",         emoji: "✈️", bg: "#d6ecff" },
  { name: "Hotel",          emoji: "🏨", bg: "#d6ecff" },
  { name: "Entertainment",  emoji: "🎬", bg: "#ffd6f2" },
  { name: "Games",          emoji: "🎮", bg: "#ffd6f2" },
  { name: "Music",          emoji: "🎵", bg: "#ffd6f2" },
  { name: "Medical",        emoji: "⚕️", bg: "#ffd6d6" },
  { name: "Pharmacy",       emoji: "💊", bg: "#ffd6d6" },
  { name: "Shopping",       emoji: "🛍️", bg: "#fde2f3" },
  { name: "Clothing",       emoji: "👕", bg: "#fde2f3" },
  { name: "Gift",           emoji: "🎁", bg: "#fde2f3" },
  { name: "Education",      emoji: "🎓", bg: "#d6ecff" },
  { name: "Pets",           emoji: "🐾", bg: "#fff2cc" },
  { name: "Insurance",      emoji: "🛡️", bg: "#e9eef0" },
  { name: "Tax",            emoji: "🧾", bg: "#e9eef0" },
  { name: "General",        emoji: "📌", bg: "#e9eef0" },
];

export type CategoryStyle = { emoji: string; bg: string };

export function categoryStyle(cat: string | null | undefined): CategoryStyle {
  if (!cat) return { emoji: "📌", bg: "#e9eef0" };
  const lower = cat.toLowerCase();
  // Match the longest key that appears in the string.
  let best: CatDef | null = null;
  for (const def of DEFS) {
    if (lower.includes(def.match) && (!best || def.match.length > best.match.length)) best = def;
  }
  return best ? { emoji: best.emoji, bg: best.bg } : { emoji: "📌", bg: "#e9eef0" };
}

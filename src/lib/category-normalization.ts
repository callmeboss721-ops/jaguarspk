/**
 * Single source of truth for ledger category normalization.
 *
 * Writers historically stored both BOT_CATS keys ("stock", "draw") and Thai
 * labels ("ค่าของ/สต๊อก", "พนักงานเบิก"), and staff can type free text.
 * Every reader must normalize through here so the same money always lands in
 * the same group, regardless of which spelling was stored.
 */

export const CATEGORY_CANONICAL = {
  stock: "ค่าของ/สต๊อก",
  draw: "พนักงานเบิก",
} as const;

export type CategoryGroup = keyof typeof CATEGORY_CANONICAL;

export const CATEGORY_ALIASES: Record<CategoryGroup, readonly string[]> = {
  stock: ["ค่าของ/สต๊อก", "stock", "ค่าสต๊อก", "ค่าสต๊อก", "ค่าของ", "วัตถุดิบ"],
  draw: ["พนักงานเบิก", "draw", "เบิกพนักงาน", "เบิก"],
};

const aliasToGroup = new Map<string, CategoryGroup>();
for (const [group, aliases] of Object.entries(CATEGORY_ALIASES) as [CategoryGroup, readonly string[]][]) {
  for (const alias of aliases) aliasToGroup.set(alias.trim().toLowerCase(), group);
}

/** Canonical group key ("stock" | "draw") for a stored category, or null when unmatched. */
export function categoryGroupOf(category: string | null | undefined): CategoryGroup | null {
  const key = (category ?? "").trim().toLowerCase();
  if (!key) return null;
  return aliasToGroup.get(key) ?? null;
}

/** Normalize a stored category to its canonical Thai label (BOT_CATS label), else the trimmed original. */
export function normalizeCategory(category: string | null | undefined): string {
  const group = categoryGroupOf(category);
  if (group) return CATEGORY_CANONICAL[group];
  return (category ?? "").trim();
}

/** True when a stored category belongs to the given group (accepts keys and Thai labels). */
export function isCategoryGroup(category: string | null | undefined, group: CategoryGroup): boolean {
  return categoryGroupOf(category) === group;
}

export function resolveCashMovementKind(
  kind: "income" | "expense" | "adjust",
  category: string | null | undefined,
): "income" | "expense" | "withdrawal" | "adjust" {
  return kind === "expense" && isCategoryGroup(category, "draw") ? "withdrawal" : kind;
}

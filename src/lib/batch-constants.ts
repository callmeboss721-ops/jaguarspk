export type FlavorKey = "red" | "silver" | "kai";

export const FLAVOR_META: Record<
  FlavorKey,
  {
    id: FlavorKey;
    label: string;
    short: string;
    syrupLabel: string;
    emoji: string;
    price: number;
    badgeCls: string;
  }
> = {
  red: {
    id: "red",
    label: "สูตรแดง 1L",
    short: "แดง",
    syrupLabel: "Syrup ❤️ (แดง)",
    emoji: "❤️",
    price: 50,
    badgeCls: "border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-200",
  },
  silver: {
    id: "silver",
    label: "สูตรเงิน 1L",
    short: "เงิน",
    syrupLabel: "Syrup 🤍 (เงิน)",
    emoji: "🤍",
    price: 50,
    badgeCls: "border-slate-400/50 bg-slate-500/12 text-slate-700 dark:text-slate-200",
  },
  kai: {
    id: "kai",
    label: "สูตรไก่ 1L",
    short: "ไก่",
    syrupLabel: "Syrup 🐔 (ไก่)",
    emoji: "🐔",
    price: 50,
    badgeCls: "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-200",
  },
};

export const MIXER_PRESETS = [
  {
    key: "palm_sugar",
    label: "น้ำตาลสด",
    icon: "🥥",
    unitPrice: 25,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 4, 6, 10, 12],
  },
  {
    key: "dingfong",
    label: "ติ่งฟง",
    icon: "🍹",
    unitPrice: 85,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 4, 6, 10],
  },
  {
    key: "ice_sack",
    label: "น้ำแข็ง",
    icon: "🧊",
    unitPrice: 50,
    unit: "กระสอบ",
    category: "ค่าน้ำแข็ง",
    quickQtys: [1, 2, 3, 4, 5, 10],
  },
  {
    key: "syrup_red",
    label: "Syrup ❤️ (สูตรแดง)",
    icon: "❤️",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
  {
    key: "syrup_silver",
    label: "Syrup 🤍 (สูตรเงิน)",
    icon: "🤍",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
  {
    key: "syrup_kai",
    label: "Syrup 🐔 (สูตรไก่)",
    icon: "🐔",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
] as const;

export type MixerPresetKey = (typeof MIXER_PRESETS)[number]["key"];

export type BoilBatchItem = {
  id: number;
  batchCode: string;
  flavor: FlavorKey;
  palmSugarQty: number;
  dingfongQty: number;
  syrupFlavor: FlavorKey;
  syrupQty: number;
  syrupUnitCost: number;
  iceSackQty: number;
  leafOtherCost: number;
  totalCost: number;
  bottlesYield: number;
  costPerBottle: number;
  boilMinutes: number;
  addedToStock: boolean;
  loggedExpense: boolean;
  note: string | null;
  staffLabel: string | null;
  at: string;
};

export type StaffWithdrawalItem = {
  id: number;
  employeeName: string;
  amount: number;
  note: string | null;
  ledgerId: number | null;
  staffLabel: string | null;
  at: string;
};

export type EmployeeWithdrawalSummary = {
  employeeName: string;
  todayTotal: number;
  monthTotal: number;
  count: number;
};

export type BatchOverviewData = {
  batches: BoilBatchItem[];
  withdrawals: StaffWithdrawalItem[];
  employeeTotals: EmployeeWithdrawalSummary[];
};

export type SaleReceiptData = {
  orderCode: string;
  incomeAmount: number;
  productName: string;
  productSummary: string;
  productImage?: string;
  staffName: string;
  dateText: string;
  remainingText: string;
  soldTodayText: string;
  methodLabel?: string;
};

export type ExpensePocket = "counter_cash" | "working_capital" | "advance";

export const EXPENSE_POCKETS: {
  key: ExpensePocket;
  label: string;
  short: string;
  icon: string;
  hint: string;
  activeCls: string;
  badgeCls: string;
}[] = [
  {
    key: "counter_cash",
    label: "สดหน้าเคาน์เตอร์",
    short: "สดเคาน์เตอร์",
    icon: "💵",
    hint: "หักจากเงินสดในเก๊ะหน้าร้านวันนี้",
    activeCls: "border-emerald-600 bg-emerald-600 text-white",
    badgeCls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200",
  },
  {
    key: "working_capital",
    label: "เงินพักทุน",
    short: "เงินพักทุน",
    icon: "🏦",
    hint: "หักจากกองทุนหมุนเวียนที่พักไว้",
    activeCls: "border-amber-600 bg-amber-600 text-white",
    badgeCls: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200",
  },
  {
    key: "advance",
    label: "สำรองจ่าย",
    short: "สำรองจ่าย",
    icon: "💳",
    hint: "ควักจ่ายก่อนแล้วค่อยเบิกคืนจากร้าน",
    activeCls: "border-sky-600 bg-sky-600 text-white",
    badgeCls: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200",
  },
];

export function pocketMeta(key?: string | null) {
  return EXPENSE_POCKETS.find((p) => p.key === key) ?? EXPENSE_POCKETS[0];
}

export type PocketBalances = {
  counterCash: {
    available: number;
    todayCashIn: number;
    openingFloat: number;
    todaySpent: number;
  };
  workingCapital: {
    available: number;
    totalFunded: number;
    totalSpent: number;
  };
  advance: {
    pendingReimburse: number;
    todayAdvance: number;
    clearedTotal: number;
  };
};

export function availableInPocket(p: ExpensePocket, b: PocketBalances): number {
  if (p === "counter_cash") return b.counterCash.available;
  if (p === "working_capital") return b.workingCapital.available;
  return Number.POSITIVE_INFINITY;
}

export type PocketSplitResult = {
  totalExpense: number;
  pocket1: ExpensePocket;
  pocket1Amount: number;
  pocket2: ExpensePocket | null;
  pocket2Amount: number;
  avail1After: number;
  avail2After: number;
  shortfall: number;
  maxPocket1: number;
  isValid: boolean;
  needsSplit: boolean;
};

/** Compute correlated single or 2-pocket expense split based on expense total & live pocket balances. */
export function computePocketSplit(
  totalExpenseRaw: number,
  pocket1: ExpensePocket,
  pocket2Raw: ExpensePocket | null,
  balances: PocketBalances,
  customP1Raw?: number | null,
): PocketSplitResult {
  const totalExpense = Math.max(0, Math.round((Number(totalExpenseRaw) || 0) * 100) / 100);
  const avail1 = availableInPocket(pocket1, balances);
  const maxPocket1 = Math.round(Math.min(totalExpense, avail1) * 100) / 100;
  const pocket2 = pocket2Raw && pocket2Raw !== pocket1 ? pocket2Raw : null;

  if (!pocket2) {
    const shortfall = pocket1 === "advance" ? 0 : Math.max(0, Math.round((totalExpense - avail1) * 100) / 100);
    const pocket1Amount = pocket1 === "advance" ? totalExpense : Math.min(totalExpense, avail1);
    return {
      totalExpense,
      pocket1,
      pocket1Amount,
      pocket2: null,
      pocket2Amount: 0,
      avail1After: pocket1 === "advance" ? balances.advance.pendingReimburse + totalExpense : Math.max(0, Math.round((avail1 - pocket1Amount) * 100) / 100),
      avail2After: 0,
      shortfall,
      maxPocket1,
      isValid: totalExpense > 0 && shortfall === 0,
      needsSplit: shortfall > 0,
    };
  }

  const boundedP1 =
    customP1Raw != null && Number.isFinite(customP1Raw)
      ? Math.max(0, Math.min(maxPocket1, Math.round(customP1Raw * 100) / 100))
      : maxPocket1;
  const pocket2Amount = Math.max(0, Math.round((totalExpense - boundedP1) * 100) / 100);
  const avail2 = availableInPocket(pocket2, balances);
  const shortfall2 = pocket2 === "advance" ? 0 : Math.max(0, Math.round((pocket2Amount - avail2) * 100) / 100);

  return {
    totalExpense,
    pocket1,
    pocket1Amount: boundedP1,
    pocket2: pocket2Amount > 0 ? pocket2 : null,
    pocket2Amount,
    avail1After: pocket1 === "advance" ? balances.advance.pendingReimburse + boundedP1 : Math.max(0, Math.round((avail1 - boundedP1) * 100) / 100),
    avail2After: pocket2 === "advance" ? balances.advance.pendingReimburse + pocket2Amount : Math.max(0, Math.round((avail2 - pocket2Amount) * 100) / 100),
    shortfall: shortfall2,
    maxPocket1,
    isValid: totalExpense > 0 && shortfall2 === 0,
    needsSplit: false,
  };
}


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

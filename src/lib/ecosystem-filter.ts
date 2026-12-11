import { useEffect, useMemo } from "react";
import { create } from "zustand";
import {
  normalizeGranularity,
  normalizePreset,
  resolveRange,
  type DatePreset,
  type Granularity,
  type ResolvedRange,
} from "@/lib/date-range";

/**
 * ONE back-office filter shared by every page (ledger, vault, perks, staff-buy, boil).
 * Persisted to localStorage and synced across tabs, so switching pages never loses context.
 */
export type EcoCategory = "all" | "bottle" | "flower" | "smoke" | "addon";
export type EcoBranch = "main";

export type EcosystemFilter = {
  preset: DatePreset;
  from: string | null;
  to: string | null;
  granularity: Granularity;
  employee: string; // "all" or a name
  category: EcoCategory;
  branch: EcoBranch;
};

export const BRANCHES: { id: EcoBranch; label: string }[] = [{ id: "main", label: "สาขาหลัก" }];

export const ECO_CATEGORIES: { id: EcoCategory; label: string }[] = [
  { id: "all", label: "ทุกหมวด" },
  { id: "bottle", label: "น้ำท่อม" },
  { id: "flower", label: "ดอกกัญชา" },
  { id: "smoke", label: "บุหรี่" },
  { id: "addon", label: "ของเสริม" },
];

const STORAGE_KEY = "jg-eco-filter-v1";

export const DEFAULT_ECO_FILTER: EcosystemFilter = {
  preset: "today",
  from: null,
  to: null,
  granularity: "day",
  employee: "all",
  category: "all",
  branch: "main",
};

function sanitize(raw: unknown): EcosystemFilter {
  const o = (raw ?? {}) as Partial<EcosystemFilter>;
  const cat = ECO_CATEGORIES.some((c) => c.id === o.category) ? (o.category as EcoCategory) : "all";
  const date = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  return {
    preset: normalizePreset(o.preset),
    from: date(o.from),
    to: date(o.to),
    granularity: normalizeGranularity(o.granularity),
    employee: typeof o.employee === "string" && o.employee.trim() ? o.employee.trim().slice(0, 40) : "all",
    category: cat,
    branch: "main",
  };
}

type Store = EcosystemFilter & {
  hydrated: boolean;
  set: (patch: Partial<EcosystemFilter>) => void;
  reset: () => void;
  hydrate: () => void;
};

export const useEcoFilterStore = create<Store>((set, get) => ({
  ...DEFAULT_ECO_FILTER,
  hydrated: false,
  set: (patch) => {
    const next = sanitize({ ...pick(get()), ...patch });
    set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  },
  reset: () => get().set(DEFAULT_ECO_FILTER),
  hydrate: () => {
    if (get().hydrated) return;
    let saved: unknown = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      saved = null;
    }
    set({ ...sanitize(saved ?? DEFAULT_ECO_FILTER), hydrated: true });
  },
}));

function pick(s: Store): EcosystemFilter {
  return {
    preset: s.preset,
    from: s.from,
    to: s.to,
    granularity: s.granularity,
    employee: s.employee,
    category: s.category,
    branch: s.branch,
  };
}

let storageListenerBound = false;

/** Shared filter + resolved range. Hydrates once on the client and follows other tabs. */
export function useEcosystemFilter(): EcosystemFilter & {
  range: ResolvedRange;
  set: (patch: Partial<EcosystemFilter>) => void;
  reset: () => void;
  /** Serializable payload for server functions. */
  query: { preset: DatePreset; from: string | null; to: string | null; granularity: Granularity; employee: string | null; category: string | null; branch: EcoBranch };
} {
  const s = useEcoFilterStore();
  useEffect(() => {
    s.hydrate();
    if (storageListenerBound || typeof window === "undefined") return;
    storageListenerBound = true;
    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        useEcoFilterStore.setState(sanitize(JSON.parse(e.newValue)));
      } catch {
        /* ignore */
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const range = useMemo(
    () => resolveRange({ preset: s.preset, from: s.from, to: s.to }),
    [s.preset, s.from, s.to],
  );
  const query = useMemo(
    () => ({
      preset: s.preset,
      from: s.from,
      to: s.to,
      granularity: s.granularity,
      employee: s.employee === "all" ? null : s.employee,
      category: s.category === "all" ? null : s.category,
      branch: s.branch,
    }),
    [s.preset, s.from, s.to, s.granularity, s.employee, s.category, s.branch],
  );
  return { ...pick(s), range, set: s.set, reset: s.reset, query };
}

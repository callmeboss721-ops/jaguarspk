import { useEffect } from "react";
import { create } from "zustand";
import { getMenuSubcats } from "@/lib/menu-subcats-api";
import { EMPTY_SUBCAT_SNAPSHOT, type MenuSubcatSnapshot } from "@/lib/menu-subcats";

/**
 * Client-side shared subcat snapshot. One store for the whole SPA so the
 * back-office menu panel, POS grid and storefront menu stay in sync: any
 * mutation result is pushed with `setSnapshot`, and `refresh()` re-reads.
 */
type SubcatStore = {
  snapshot: MenuSubcatSnapshot;
  loaded: boolean;
  inflight: Promise<void> | null;
  setSnapshot: (s: MenuSubcatSnapshot) => void;
  refresh: () => Promise<void>;
};

export const useMenuSubcatStore = create<SubcatStore>((set, get) => ({
  snapshot: EMPTY_SUBCAT_SNAPSHOT,
  loaded: false,
  inflight: null,
  setSnapshot: (snapshot) => set({ snapshot, loaded: true }),
  refresh: () => {
    const cur = get().inflight;
    if (cur) return cur;
    const p = getMenuSubcats()
      .then((snapshot) => set({ snapshot, loaded: true }))
      .catch(() => set({ loaded: true }))
      .finally(() => set({ inflight: null }));
    set({ inflight: p });
    return p;
  },
}));

/** Read the shared subcat snapshot; fetches once on first mount anywhere in the app. */
export function useMenuSubcats(): MenuSubcatSnapshot {
  const snapshot = useMenuSubcatStore((s) => s.snapshot);
  const loaded = useMenuSubcatStore((s) => s.loaded);
  const refresh = useMenuSubcatStore((s) => s.refresh);
  useEffect(() => {
    if (!loaded) void refresh();
  }, [loaded, refresh]);
  return snapshot;
}

import { useCallback, useEffect, useRef, useState } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getMyCard, type MemberCard } from "@/lib/loyalty-api";

export type MyCardState = {
  /** Session or card still loading. */
  loading: boolean;
  /** Session resolved to no user. */
  signedOut: boolean;
  card: MemberCard | null;
  error: string | null;
  refresh: () => Promise<void>;
};

/**
 * The signed-in customer's server-side stamp card.
 * `pollMs` keeps it live (e.g. while the QR is on screen and staff is stamping).
 */
export function useMyCard(pollMs?: number): MyCardState {
  const { user, isPending } = useCurrentUserState();
  const [card, setCard] = useState<MemberCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const userId = user?.id ?? null;
  const alive = useRef(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const next = await getMyCard();
      if (alive.current) {
        setCard(next);
        setError(null);
      }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : "โหลดบัตรไม่สำเร็จ");
    }
  }, [userId]);

  useEffect(() => {
    alive.current = true;
    if (!userId) {
      setCard(null);
      return;
    }
    setFetching(true);
    void refresh().finally(() => alive.current && setFetching(false));
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      alive.current = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [userId, refresh]);

  useEffect(() => {
    if (!pollMs || !userId) return;
    const id = window.setInterval(() => void refresh(), pollMs);
    return () => window.clearInterval(id);
  }, [pollMs, userId, refresh]);

  return {
    loading: !mounted || isPending || (!!userId && !card && fetching),
    signedOut: mounted && !isPending && !userId,
    card,
    error,
    refresh,
  };
}

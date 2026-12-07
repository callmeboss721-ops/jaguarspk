import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
  Lock,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Stamp,
  Users,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminCard,
  EmptyState,
  InlineError,
  PageHeader,
  Pill,
  Spinner,
  StatCard,
  formatBaht,
  formatDateTime,
  formatNumber,
  relativeTime,
} from "@/components/admin/admin-ui";
import { STAFF_EVENT, readStaffSession, type StaffSession } from "@/components/staff-gate";
import {
  MEMBER_PAGE_SIZE,
  VIP_TAG_PRESETS,
  buildPageWindow,
  cleanThaiPhoneInput,
  formatThaiPhone,
} from "@/components/staff-member-console";
import { staffCustomerDetail, type CustomerDetail } from "@/lib/admin-api";
import {
  STAMP_GOAL,
  staffSearchMembers,
  staffUpdateMember,
  type MemberSearchFilter,
  type MemberSearchResult,
  type MemberSearchSort,
  type StaffMemberRow,
  type StaffMemberView,
} from "@/lib/loyalty-api";
import { parsePageParam } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type CustomersSearchParams = {
  page?: number;
};

export const Route = createFileRoute("/customers")({
  validateSearch: (s: Record<string, unknown>): CustomersSearchParams => {
    const page = parsePageParam(s.page);
    return page !== undefined ? { page } : {};
  },
  head: () => ({ meta: [{ title: "ลูกค้า & ประวัติซื้อ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: CustomersPage,
});

const ORDER_STATUS: Record<string, { label: string; tone: "gold" | "sky" | "emerald" | "rose" }> = {
  received: { label: "รอจัดส่ง", tone: "gold" },
  delivering: { label: "กำลังส่ง", tone: "sky" },
  delivered: { label: "ส่งแล้ว", tone: "emerald" },
  cancelled: { label: "ยกเลิก", tone: "rose" },
};

const FILTER_OPTIONS: {
  id: MemberSearchFilter;
  label: string;
  icon?: string;
}[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "near_vip", label: "ใกล้ครบ 10 (7–9)", icon: "/brand/v4/png/128/spark-bonus.png" },
  { id: "ready_free", label: "ครบ 10 พร้อมแลก", icon: "/brand/v4/png/128/reward-gift.png" },
  { id: "recent", label: "ล่าสุด" },
];

const SORT_OPTIONS: { id: MemberSearchSort; label: string }[] = [
  { id: "recent", label: "เรียง: ล่าสุด" },
  { id: "points_desc", label: "เรียง: แต้มสูงสุด" },
  { id: "stamps_desc", label: "เรียง: สะสมรวมมากสุด" },
  { id: "name_asc", label: "เรียง: ชื่อ ก-ฮ" },
];

function safeReadStaffLabel(): string | undefined {
  try {
    const val = sessionStorage.getItem("jg-staff-name")?.trim();
    return val || undefined;
  } catch {
    return undefined;
  }
}

function queryKeyOf(
  token: string,
  q: string,
  page: number,
  filter: MemberSearchFilter,
  sort: MemberSearchSort,
) {
  return `${token}\0${q}\0${page}\0${filter}\0${sort}`;
}

function CustomersPage() {
  const { page: initialPage } = Route.useSearch();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const token = session?.token ?? "";
  const isOwner = Boolean(session && (session.role === "owner" || session.token.startsWith("owner.")));

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<MemberSearchFilter>("all");
  const [sort, setSort] = useState<MemberSearchSort>("recent");
  const [page, setPage] = useState<number>(() =>
    initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1,
  );

  const [result, setResult] = useState<MemberSearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailEmptyHistory, setDetailEmptyHistory] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<StaffMemberRow | null>(null);

  const listSeqRef = useRef(0);
  const detailSeqRef = useRef(0);
  const lastLoadedKeyRef = useRef<string | null>(null);
  const prevInitialPageRef = useRef<number | undefined>(initialPage);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevInitialPageRef.current === initialPage) return;
    prevInitialPageRef.current = initialPage;
    setPage(initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1);
  }, [initialPage]);

  useEffect(() => {
    unlockSfx();
    const syncSession = () => {
      setSession(readStaffSession());
      setSessionChecked(true);
    };
    syncSession();
    window.addEventListener(STAFF_EVENT, syncSession);
    return () => window.removeEventListener(STAFF_EVENT, syncSession);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(id);
  }, [notice]);

  // 220ms debounced search; clear immediately
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedQuery) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (trimmed === "") {
      setDebouncedQuery("");
      setPage(1);
      return;
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      setDebouncedQuery(trimmed);
      setPage(1);
    }, 220);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [searchInput, debouncedQuery]);

  const fetchMembers = useCallback(
    async (opts?: {
      q?: string;
      page?: number;
      filter?: MemberSearchFilter;
      sort?: MemberSearchSort;
      silent?: boolean;
      force?: boolean;
    }) => {
      if (!sessionChecked) return;
      if (!token) {
        setLoading(false);
        return;
      }
      const targetQ = opts?.q ?? debouncedQuery;
      const targetPage = opts?.page ?? page;
      const targetFilter = opts?.filter ?? filter;
      const targetSort = opts?.sort ?? sort;
      const key = queryKeyOf(token, targetQ, targetPage, targetFilter, targetSort);
      if (!opts?.force && lastLoadedKeyRef.current === key) return;

      lastLoadedKeyRef.current = key;
      const seq = ++listSeqRef.current;
      if (!opts?.silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await staffSearchMembers({
          data: {
            token,
            q: targetQ,
            page: targetPage,
            pageSize: MEMBER_PAGE_SIZE,
            filter: targetFilter,
            sort: targetSort,
          },
        });
        if (seq !== listSeqRef.current) return;
        lastLoadedKeyRef.current = queryKeyOf(token, targetQ, res.page, targetFilter, targetSort);
        setResult(res);
        if (res.page !== targetPage) {
          setPage(res.page);
        }
      } catch (e) {
        if (seq !== listSeqRef.current) return;
        lastLoadedKeyRef.current = null;
        if (!opts?.silent) {
          playSfx("error");
          setError(e instanceof Error ? e.message : "โหลดรายชื่อสมาชิกไม่สำเร็จ");
        }
      } finally {
        if (seq === listSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [sessionChecked, token, debouncedQuery, page, filter, sort],
  );

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    unlockSfx();
    playSfx("tap");
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const trimmed = searchInput.trim();
    setDebouncedQuery(trimmed);
    setPage(1);
    void fetchMembers({ q: trimmed, page: 1, force: true });
  };

  const handleFilterChange = (nextFilter: MemberSearchFilter) => {
    if (nextFilter === filter) return;
    unlockSfx();
    playSfx("tap");
    setFilter(nextFilter);
    setPage(1);
    setOpenId(null);
  };

  const handleSortChange = (nextSort: MemberSearchSort) => {
    if (nextSort === sort) return;
    unlockSfx();
    playSfx("tap");
    setSort(nextSort);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const maxPage = result?.totalPages ?? 1;
    const clamped = Math.min(maxPage, Math.max(1, nextPage));
    if (clamped === page || loading) return;
    unlockSfx();
    playSfx("tap");
    setPage(clamped);
    setOpenId(null);
  };

  const toggleExpand = async (customer: StaffMemberRow) => {
    unlockSfx();
    playSfx("tap");
    if (openId === customer.userId) {
      detailSeqRef.current += 1;
      setOpenId(null);
      setDetail(null);
      setDetailLoading(false);
      setDetailEmptyHistory(false);
      setDetailError(null);
      return;
    }

    const seq = ++detailSeqRef.current;
    setOpenId(customer.userId);
    setDetail(null);
    setDetailLoading(true);
    setDetailEmptyHistory(false);
    setDetailError(null);

    try {
      const loaded = await staffCustomerDetail({ data: { token, userId: customer.userId } });
      if (seq !== detailSeqRef.current) return;
      setDetail(loaded);
    } catch (e) {
      if (seq !== detailSeqRef.current) return;
      const msg = e instanceof Error ? e.message : "โหลดประวัติออเดอร์ไม่สำเร็จ";
      if (msg.includes("ไม่พบลูกค้า")) {
        setDetailEmptyHistory(true);
      } else {
        playSfx("error");
        setDetailError(msg);
      }
    } finally {
      if (seq === detailSeqRef.current) {
        setDetailLoading(false);
      }
    }
  };

  const patchUpdatedMember = useCallback((updated: StaffMemberView, targetUserId: string) => {
    setResult((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((row) => {
        if (row.userId !== targetUserId && row.userId !== updated.userId) return row;
        const kratomPoints = updated.balances.kratom;
        const cannabisPoints = updated.balances.cannabis;
        const displayName = updated.nickname || updated.phone || updated.memberCode || row.displayName;
        return {
          ...row,
          memberCode: updated.memberCode,
          displayName,
          nickname: updated.nickname,
          phone: updated.phone,
          qrKey: updated.qrKey,
          lookupKey: updated.phone || row.userId,
          note: updated.note !== undefined ? updated.note : row.note,
          vipTag: updated.vipTag !== undefined ? updated.vipTag : row.vipTag,
          kratomPoints,
          cannabisPoints,
          maxPoints: Math.max(kratomPoints, cannabisPoints),
        };
      });
      return { ...prev, items };
    });
  }, []);

  const counts = result?.counts ?? { all: 0, nearVip: 0, readyFree: 0 };
  const items = result?.items ?? [];
  const total = result?.total ?? 0;
  const curPage = result?.page ?? page;
  const totalPages = result?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (curPage - 1) * MEMBER_PAGE_SIZE + 1;
  const endIdx = total === 0 ? 0 : Math.min(total, startIdx + items.length - 1);
  const pageSpend = useMemo(() => items.reduce((sum, c) => sum + c.spend, 0), [items]);
  const pageWindow = useMemo(() => buildPageWindow(curPage, totalPages), [curPage, totalPages]);

  return (
    <AdminShell>
      <PageHeader
        kicker="ทะเบียนสมาชิก · JAGUAR SPK"
        title="ลูกค้า & ประวัติซื้อ"
        description="ค้นหาสมาชิก 10 รายการต่อหน้า ดูแต้มสะสม แก้ไขข้อมูล และเปิดหน้าตอกบัตรได้ทันที"
        actions={
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              void fetchMembers({ force: true });
            }}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> รีเฟรช
          </button>
        }
      />

      {error && (
        <div className="mb-4">
          <InlineError message={error} />
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-sm font-semibold text-em-hi"
        >
          <Check size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 4 Real KPI Cards powered by server counts */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="สมาชิกทั้งหมด"
          value={formatNumber(counts.all)}
          hint={debouncedQuery ? "ตรงกับคำค้นหา" : "ทั้งหมดในระบบ"}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="ใกล้ครบ 10 (7–9)"
          value={formatNumber(counts.nearVip)}
          hint="ลูกค้า VIP ใกล้แลกฟรี"
          icon={Sparkles}
          tone="gold"
        />
        <StatCard
          label="ครบ 10 พร้อมแลก"
          value={formatNumber(counts.readyFree)}
          hint="พร้อมรับสิทธิ์ 10 แถม 1"
          icon={Gift}
          tone="sky"
        />
        <StatCard
          label="แสดงหน้านี้"
          value={`${curPage}/${totalPages}`}
          hint={pageSpend > 0 ? `ยอดซื้อหน้านี้ ${formatBaht(pageSpend)}` : "10 รายการต่อหน้า"}
          icon={Stamp}
          tone="violet"
        />
      </div>

      <AdminCard className="p-3 sm:p-4">
        {/* Compliant Search + Sort Bar (min-h-[44px], text-base sm:text-sm) */}
        <form className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={handleSearchSubmit}>
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาชื่อเล่น เบอร์โทร รหัส 6 หลัก หรือหมายเหตุ..."
              autoComplete="off"
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/30 pl-9 pr-11 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="ล้างคำค้นหา"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setSearchInput("");
                  setDebouncedQuery("");
                  setPage(1);
                }}
                className="absolute right-0.5 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="เรียงลำดับรายชื่อสมาชิก"
              value={sort}
              onChange={(e) => handleSortChange(e.target.value as MemberSearchSort)}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-base font-semibold text-ink focus:border-emerald-400/50 focus:outline-none sm:w-auto sm:flex-none sm:text-sm"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#0d1210] text-ink">
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={loading && !result}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-4 text-sm font-bold text-em-hi transition hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : "ค้นหา"}
            </button>
          </div>
        </form>

        {/* Compliant Quick VIP Filter Pills (min-h-[44px]) */}
        <div
          className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="ตัวกรองกลุ่มสมาชิก"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const badgeCount =
              opt.id === "all"
                ? counts.all
                : opt.id === "near_vip"
                  ? counts.nearVip
                  : opt.id === "ready_free"
                    ? counts.readyFree
                    : undefined;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleFilterChange(opt.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition active:scale-[0.98] ${
                  active
                    ? "border-emerald-400/55 bg-emerald-500/20 text-em-hi"
                    : "border-white/10 bg-white/5 text-muted hover:text-ink"
                }`}
              >
                {opt.icon && (
                  <img
                    src={opt.icon}
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    decoding="async"
                    className="size-[18px] shrink-0 object-contain"
                  />
                )}
                <span>{opt.label}</span>
                {typeof badgeCount === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-black ${
                      active ? "bg-emerald-400 text-emerald-950" : "bg-white/10 text-ink"
                    }`}
                  >
                    {formatNumber(badgeCount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 10/Page Member List */}
        {loading && !result ? (
          <Spinner label="กำลังโหลดรายชื่อสมาชิก..." />
        ) : items.length === 0 ? (
          <EmptyState
            title={counts.all === 0 && !debouncedQuery ? "ยังไม่มีสมาชิกในระบบ" : "ไม่พบสมาชิกที่ค้นหา"}
            hint={
              counts.all === 0 && !debouncedQuery
                ? "สมาชิกที่ลงทะเบียนผ่านหน้าร้านหรือหน้าเคาน์เตอร์จะแสดงที่นี่"
                : "ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง"
            }
            icon={Search}
          />
        ) : (
          <ul className="grid grid-cols-1 min-w-0 gap-2.5" id="customers-list">
            {items.map((c) => {
              const open = openId === c.userId;
              return (
                <li
                  key={c.userId}
                  data-customer-row={c.userId}
                  data-member-row={c.userId}
                  className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03]"
                >
                  <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => void toggleExpand(c)}
                      aria-expanded={open}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span className="grid grid-cols-1 size-10 shrink-0 place-items-center rounded-full bg-emerald-500/15 font-display text-sm font-black text-em-hi">
                        {c.displayName.trim().charAt(0).toUpperCase() || "ส"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <p data-member-name className="min-w-0 max-w-full truncate text-sm font-bold text-ink">
                            {c.displayName}
                          </p>
                          {c.vipTag && (
                            <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-gold">
                              <img
                                src="/brand/v4/png/128/crown-vip.png"
                                alt=""
                                aria-hidden="true"
                                width={13}
                                height={13}
                                decoding="async"
                                className="size-3.5 shrink-0 object-contain"
                              />
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{c.vipTag}</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-muted">
                          {c.phone ? formatThaiPhone(c.phone) : c.memberCode}
                          {c.orderCount > 0 ? ` · ${formatBaht(c.spend)} (${c.orderCount} บิล)` : ""}
                        </p>
                        {c.note && (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            หมายเหตุ: <span className="text-ink/90">{c.note}</span>
                          </p>
                        )}
                      </div>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
                      />
                    </button>

                    {/* Dual Brand Stamp Badges + 1-Tap Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="flex items-center gap-1.5">
                        <Pill tone="emerald">
                          <img
                            src="/brand/pos/pos-cat-bottle.webp"
                            alt=""
                            aria-hidden="true"
                            width={16}
                            height={16}
                            decoding="async"
                            className="size-4 shrink-0 object-contain"
                          />
                          <span className="font-mono">
                            {c.kratomPoints}/{STAMP_GOAL}
                          </span>
                        </Pill>
                        <Pill tone="violet">
                          <img
                            src="/brand/pos/pos-cat-flower.webp"
                            alt=""
                            aria-hidden="true"
                            width={16}
                            height={16}
                            decoding="async"
                            className="size-4 shrink-0 object-contain"
                          />
                          <span className="font-mono">
                            {c.cannabisPoints}/{STAMP_GOAL}
                          </span>
                        </Pill>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link
                          to="/staff"
                          search={{ view: "stamp", pick: c.lookupKey }}
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 active:scale-[0.98]"
                        >
                          <img
                            src="/brand/v4/png/128/stamp-coin.png"
                            alt=""
                            aria-hidden="true"
                            width={16}
                            height={16}
                            decoding="async"
                            className="size-4 shrink-0 object-contain"
                          />
                          <span>ไปตอกบัตร</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setEditTarget(c);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-ink transition hover:bg-white/10 active:scale-[0.98]"
                        >
                          <Pencil size={14} />
                          <span>แก้ไข</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {open && (
                    <div className="border-t border-white/10 px-3 pb-3 pt-2.5">
                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                        <DetailStat label="ยอดซื้อรวม" value={formatBaht(c.spend)} />
                        <DetailStat label="จำนวนออเดอร์" value={`${formatNumber(c.orderCount)} บิล`} />
                        <DetailStat label="แต้มสะสมรวม" value={`${formatNumber(c.totalStamps)} แต้ม`} />
                        <DetailStat label="แลกฟรีแล้ว" value={`${formatNumber(c.redeemCount)} ครั้ง`} />
                        <DetailStat label="อัปเดตล่าสุด" value={relativeTime(c.lastStampAt ?? c.since)} />
                      </div>

                      {(c.vipTag || c.note) && (
                        <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs">
                          {c.vipTag && (
                            <span className="inline-flex max-w-full min-w-0 items-center gap-1 font-bold text-gold">
                              <img
                                src="/brand/v4/png/128/crown-vip.png"
                                alt=""
                                aria-hidden="true"
                                width={14}
                                height={14}
                                decoding="async"
                                className="size-3.5 shrink-0 object-contain"
                              />
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{c.vipTag}</span>
                            </span>
                          )}
                          {c.note && (
                            <span className="min-w-0 break-words [overflow-wrap:anywhere] text-ink/90">
                              หมายเหตุ: {c.note}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="mt-3 text-[11px] font-bold tracking-wider text-muted">ประวัติการสั่งซื้อ</p>
                      {detailLoading ? (
                        <div className="flex items-center gap-2 py-3 text-xs text-muted">
                          <Loader2 size={14} className="animate-spin" /> กำลังโหลดประวัติออเดอร์...
                        </div>
                      ) : detailError ? (
                        <p className="py-2 text-xs text-rose-300">{detailError}</p>
                      ) : detailEmptyHistory ? (
                        <p className="py-2 text-xs text-muted">ยังไม่มีประวัติออเดอร์</p>
                      ) : detail && detail.customer.userId === c.userId ? (
                        detail.orders.length === 0 ? (
                          <p className="py-2 text-xs text-muted">ยังไม่มีประวัติออเดอร์</p>
                        ) : (
                          <ul className="mt-1.5 grid grid-cols-1 min-w-0 gap-1.5">
                            {detail.orders.map((o) => {
                              const meta = ORDER_STATUS[o.status] ?? { label: o.status, tone: "slate" as const };
                              return (
                                <li
                                  key={`${o.orderCode}-${o.createdAt}`}
                                  className="min-w-0 rounded-lg border border-white/10 bg-black/25 px-2.5 py-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold text-ink">{o.orderCode}</span>
                                    <div className="flex items-center gap-1.5">
                                      <Pill tone={meta.tone}>{meta.label}</Pill>
                                      <span className="font-mono text-xs font-bold text-em-hi">
                                        {formatBaht(o.total)}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="mt-1 truncate text-[11px] text-muted">
                                    {formatDateTime(o.createdAt)} ·{" "}
                                    {o.items.map((i) => `${i.name} ×${i.qty}`).join(", ") || "ไม่มีรายการ"}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>
                        )
                      ) : (
                        <p className="py-2 text-xs text-muted">ยังไม่มีประวัติออเดอร์</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Crisp Thai Pagination Bar */}
        <nav
          id="customers-pagination"
          aria-label="แบ่งหน้าสมาชิก"
          className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs font-semibold text-muted">
            {loading && !result
              ? "กำลังโหลดข้อมูลแบ่งหน้า..."
              : total > 0
                ? `หน้า ${curPage} / ${totalPages} · แสดง ${startIdx}–${endIdx} จาก ${formatNumber(total)} คน`
                : "หน้า 1 / 1 · แสดง 0 จาก 0 คน"}
          </p>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={curPage <= 1 || loading}
              onClick={() => handlePageChange(curPage - 1)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronLeft size={15} />
              <span>ก่อนหน้า</span>
            </button>

            {pageWindow.map((entry) =>
              typeof entry === "number" ? (
                <button
                  key={entry}
                  type="button"
                  disabled={loading}
                  aria-current={entry === curPage ? "page" : undefined}
                  onClick={() => handlePageChange(entry)}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border font-mono text-xs font-extrabold transition ${
                    entry === curPage
                      ? "border-emerald-400/60 bg-emerald-500 text-emerald-950"
                      : "border-white/10 bg-white/5 text-ink hover:bg-white/10"
                  }`}
                >
                  {entry}
                </button>
              ) : (
                <span
                  key={entry}
                  aria-hidden="true"
                  className="inline-flex min-h-[44px] min-w-[24px] items-center justify-center text-xs font-bold text-muted"
                >
                  …
                </span>
              ),
            )}

            <button
              type="button"
              disabled={curPage >= totalPages || loading}
              onClick={() => handlePageChange(curPage + 1)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-40"
            >
              <span>ถัดไป</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </nav>
      </AdminCard>

      {editTarget && typeof document !== "undefined"
        ? createPortal(
            <CustomerEditModal
              token={token}
              isOwner={isOwner}
              target={editTarget}
              onClose={() => setEditTarget(null)}
              onSaved={(updated) => {
                playSfx("save");
                const uid = editTarget.userId;
                setEditTarget(null);
                patchUpdatedMember(updated, uid);
                void fetchMembers({ silent: true, force: true });
                setNotice(`บันทึกข้อมูลสมาชิก “${updated.memberCode}” เรียบร้อยแล้ว`);
              }}
            />,
            document.body,
          )
        : null}
    </AdminShell>
  );
}

function CustomerEditModal({
  token,
  isOwner,
  target,
  onClose,
  onSaved,
}: {
  token: string;
  isOwner: boolean;
  target: StaffMemberRow;
  onClose: () => void;
  onSaved: (updated: StaffMemberView) => void;
}) {
  const [nickname, setNickname] = useState(target.nickname ?? "");
  const [vipTag, setVipTag] = useState(target.vipTag ?? "");
  const [note, setNote] = useState(target.note ?? "");
  const [phone, setPhone] = useState(target.phone ?? "");
  const [kratomPoints, setKratomPoints] = useState(target.kratomPoints);
  const [cannabisPoints, setCannabisPoints] = useState(target.cannabisPoints);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusSelector =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusTimer = window.setTimeout(() => {
      const root = dialogRef.current;
      if (!root) return;
      const first = Array.from(root.querySelectorAll<HTMLElement>(focusSelector)).find(
        (el) => el.getClientRects().length > 0,
      );
      (first ?? root).focus({ preventScroll: true });
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const focusSelector =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        playSfx("tap");
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const items = Array.from(root.querySelectorAll<HTMLElement>(focusSelector)).filter(
          (el) => el.getClientRects().length > 0,
        );
        if (items.length === 0) {
          e.preventDefault();
          root.focus();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !root.contains(active) || active === root) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    unlockSfx();
    setLocalError(null);

    const trimmedNick = nickname.trim().replace(/\s+/g, " ");
    const initialNick = (target.nickname ?? "").trim().replace(/\s+/g, " ");
    let nextNickname: string | undefined;
    if (trimmedNick !== initialNick) {
      if (trimmedNick.length === 0) {
        playSfx("error");
        setLocalError("กรุณากรอกชื่อเล่นสมาชิก");
        return;
      }
      if (/^\d+$/.test(trimmedNick)) {
        playSfx("error");
        setLocalError("ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน");
        return;
      }
      if (trimmedNick.length > 30) {
        playSfx("error");
        setLocalError("ชื่อเล่นต้องยาวไม่เกิน 30 ตัวอักษร");
        return;
      }
      nextNickname = trimmedNick;
    }

    let nextPhone: string | undefined;
    let nextKratom: number | undefined;
    let nextCannabis: number | undefined;

    if (isOwner) {
      const rawPhone = phone.trim();
      if (rawPhone.length === 0) {
        if (target.phone !== null) {
          playSfx("error");
          setLocalError("ไม่สามารถลบเบอร์โทรเดิมได้ กรุณากรอกเบอร์ 10 หลัก");
          return;
        }
      } else {
        const cleaned = cleanThaiPhoneInput(rawPhone);
        if (!cleaned) {
          playSfx("error");
          setLocalError("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
          return;
        }
        if (cleaned !== (target.phone ?? "")) {
          nextPhone = cleaned;
        }
      }

      if (!Number.isInteger(kratomPoints) || kratomPoints < 0 || kratomPoints > STAMP_GOAL) {
        playSfx("error");
        setLocalError(`แต้มน้ำกระท่อมต้องเป็นจำนวนเต็ม 0–${STAMP_GOAL}`);
        return;
      }
      if (!Number.isInteger(cannabisPoints) || cannabisPoints < 0 || cannabisPoints > STAMP_GOAL) {
        playSfx("error");
        setLocalError(`แต้มกัญชาต้องเป็นจำนวนเต็ม 0–${STAMP_GOAL}`);
        return;
      }
      if (kratomPoints !== target.kratomPoints) nextKratom = kratomPoints;
      if (cannabisPoints !== target.cannabisPoints) nextCannabis = cannabisPoints;
    }

    const trimmedVipTag = vipTag.trim().slice(0, 32);
    const trimmedNote = note.trim().slice(0, 200);

    setSaving(true);
    try {
      const updated = await staffUpdateMember({
        data: {
          token,
          userId: target.userId,
          nickname: nextNickname,
          phone: isOwner ? nextPhone : undefined,
          vipTag: trimmedVipTag || null,
          note: trimmedNote || null,
          kratomPoints: isOwner ? nextKratom : undefined,
          cannabisPoints: isOwner ? nextCannabis : undefined,
          staffLabel: safeReadStaffLabel(),
        },
      });
      onSaved(updated);
    } catch (err) {
      playSfx("error");
      setLocalError(err instanceof Error ? err.message : "บันทึกข้อมูลสมาชิกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      id="customers-edit-member-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customers-edit-member-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-[2px] outline-none sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          playSfx("tap");
          onClose();
        }
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/10 bg-[#0d1210] p-4 text-ink shadow-2xl sm:rounded-2xl sm:p-5">
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/v4/png/128/crown-vip.png"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              decoding="async"
              className="size-8 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <h3 id="customers-edit-member-title" className="truncate font-display text-base font-extrabold text-ink">
                แก้ไขข้อมูลสมาชิก
              </h3>
              <p className="truncate text-xs text-muted">
                {target.displayName}
                {target.phone ? ` · ${formatThaiPhone(target.phone)}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            aria-label="ปิดหน้าต่างแก้ไขสมาชิก"
            onClick={() => {
              playSfx("tap");
              onClose();
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>

        <form className="mt-4 grid grid-cols-1 min-w-0 gap-3.5" onSubmit={(e) => void handleSubmit(e)}>
          {localError && <InlineError message={localError} />}

          <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-muted">
            <span>ชื่อเล่นสมาชิก (1–30 ตัวอักษร)</span>
            <input
              type="text"
              name="nickname"
              value={nickname}
              maxLength={30}
              placeholder="เช่น น้องปาล์ม"
              onChange={(e) => setNickname(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/35 px-3 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
            />
          </label>

          <div className="grid grid-cols-1 min-w-0 gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted">ป้าย VIP / แท็กลูกค้า</span>
              {vipTag && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setVipTag("");
                  }}
                  className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-rose-300 hover:underline"
                >
                  ล้างป้าย
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VIP_TAG_PRESETS.map((preset) => {
                const active = vipTag.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      playSfx("tap");
                      setVipTag(active ? "" : preset);
                    }}
                    className={`inline-flex min-h-[44px] items-center rounded-xl border px-3 text-xs font-bold transition ${
                      active
                        ? "border-amber-400/60 bg-amber-400/20 text-gold"
                        : "border-white/10 bg-white/5 text-ink hover:border-amber-400/40"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              name="vipTag"
              value={vipTag}
              maxLength={32}
              placeholder="หรือพิมพ์ป้ายเอง (เว้นว่างเพื่อล้างป้าย)"
              onChange={(e) => setVipTag(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/35 px-3 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
            />
          </div>

          <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-muted">
            <span>หมายเหตุสมาชิก</span>
            <textarea
              name="note"
              rows={3}
              value={note}
              maxLength={200}
              placeholder="เพิ่มบันทึกช่วยจำ (เว้นว่างเพื่อล้างหมายเหตุ)"
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[88px] w-full rounded-xl border border-white/10 bg-black/35 p-3 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
            />
          </label>

          {/* Phone (Owner-only editable, Staff read-only locked) */}
          <div className="grid grid-cols-1 min-w-0 gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted">เบอร์โทรศัพท์ (10 หลัก)</span>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-gold">
                  <Lock size={11} /> เฉพาะเจ้าของร้าน
                </span>
              )}
            </div>
            {isOwner ? (
              <input
                type="tel"
                name="phone"
                inputMode="tel"
                value={phone}
                maxLength={20}
                placeholder="0812345678"
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/35 px-3 font-mono text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
              />
            ) : (
              <div className="flex min-h-[44px] items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 font-mono text-sm text-muted">
                <span>{target.phone ? formatThaiPhone(target.phone) : "ยังไม่ระบุเบอร์"}</span>
                <Lock size={14} aria-hidden="true" />
              </div>
            )}
          </div>

          {/* Direct Stamp Points Override (Owner-only editable, Staff read-only locked) */}
          <div className="grid grid-cols-1 min-w-0 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">ปรับแต้มสะสมโดยตรง (0–10)</span>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-gold">
                  <Lock size={11} /> เฉพาะเจ้าของร้าน
                </span>
              )}
            </div>
            {isOwner ? (
              <div className="grid grid-cols-1 min-w-0 gap-2 sm:grid-cols-2">
                <DarkPointStepper
                  name="kratomPoints"
                  label="น้ำกระท่อม 1L"
                  ariaLabel="จำนวนแต้มกระท่อม น้ำกระท่อม 1L"
                  icon="/brand/pos/pos-cat-bottle.webp"
                  value={kratomPoints}
                  onChange={setKratomPoints}
                />
                <DarkPointStepper
                  name="cannabisPoints"
                  label="กัญชา"
                  ariaLabel="จำนวนแต้มกัญชา"
                  icon="/brand/pos/pos-cat-flower.webp"
                  value={cannabisPoints}
                  onChange={setCannabisPoints}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <img
                    src="/brand/pos/pos-cat-bottle.webp"
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    decoding="async"
                    className="size-4 object-contain"
                  />
                  น้ำ 1L: <b className="font-mono text-ink">{target.kratomPoints}/10</b>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <img
                    src="/brand/pos/pos-cat-flower.webp"
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    decoding="async"
                    className="size-4 object-contain"
                  />
                  กัญชา: <b className="font-mono text-ink">{target.cannabisPoints}/10</b>
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                playSfx("tap");
                onClose();
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-bold text-ink hover:bg-white/10"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              <span>บันทึกการแก้ไข</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DarkPointStepper({
  name,
  label,
  ariaLabel,
  icon,
  value,
  onChange,
}: {
  name?: string;
  label: string;
  ariaLabel?: string;
  icon: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 min-w-0 gap-1.5 rounded-xl border border-white/10 bg-black/30 p-2.5">
      <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
        <img
          src={icon}
          alt=""
          aria-hidden="true"
          width={18}
          height={18}
          decoding="async"
          className="size-[18px] object-contain"
        />
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`ลดแต้ม ${label}`}
          disabled={value <= 0}
          onClick={() => {
            playSfx("tap");
            onChange(Math.max(0, value - 1));
          }}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink hover:bg-white/10 disabled:opacity-40"
        >
          <Minus size={15} />
        </button>
        <input
          type="number"
          name={name}
          inputMode="numeric"
          aria-label={ariaLabel ?? `จำนวนแต้ม ${label}`}
          min={0}
          max={STAMP_GOAL}
          step={1}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            if (Number.isNaN(parsed)) {
              onChange(0);
              return;
            }
            onChange(Math.min(STAMP_GOAL, Math.max(0, parsed)));
          }}
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-white/10 bg-black/40 px-2 text-center font-mono text-base font-extrabold text-ink focus:border-emerald-400/50 focus:outline-none sm:text-sm"
        />
        <button
          type="button"
          aria-label={`เพิ่มแต้ม ${label}`}
          disabled={value >= STAMP_GOAL}
          onClick={() => {
            playSfx("tap");
            onChange(Math.min(STAMP_GOAL, value + 1));
          }}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink hover:bg-white/10 disabled:opacity-40"
        >
          <Plus size={15} />
        </button>
      </div>
    </div>
  );
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-2.5 py-2">
      <p className="text-[10px] font-semibold text-muted">{label}</p>
      <p className="mt-0.5 truncate text-xs font-bold text-ink">{value}</p>
    </div>
  );
}

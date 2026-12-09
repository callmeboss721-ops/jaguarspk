import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CameraOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Gift,
  Loader2,
  Lock,
  Minus,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Stamp,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import {
  KINDS,
  STAMP_GOAL,
  parseMemberCode,
  staffApply,
  staffCreateMember,
  staffLookup,
  staffPurgeTestMembers,
  staffSearchMembers,
  staffUpdateMember,
  type MemberSearchFilter,
  type MemberSearchResult,
  type MemberSearchSort,
  type StaffMemberRow,
  type StaffMemberView,
  type StampAction,
  type StampKind,
} from "@/lib/loyalty-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import {
  BrandPngButton,
  BrandStatusBadge,
} from "@/components/ui/brand-locked-assets";
import { BadgeIcon } from "@/components/ui/badge-icon";

export const MEMBER_PAGE_SIZE = 10;

export const VIP_TAG_PRESETS = ["VIP ประจำ", "สายน้ำ 1L", "สายดอก", "ลูกค้าดึก", "ส่งฟรีพิเศษ"] as const;

const KIND_META: Record<
  StampKind,
  {
    label: string;
    shortLabel: string;
    icon: string;
    passClass: string;
  }
> = {
  kratom: {
    label: "บัตรน้ำกระท่อม 1L",
    shortLabel: "น้ำ 1L",
    icon: "/icons/3d/krt-red.webp",
    passClass: "pass-kratom",
  },
  cannabis: {
    label: "บัตรกัญชา",
    shortLabel: "ดอก",
    icon: "/icons/3d/cnb-cat.webp",
    passClass: "pass-flower",
  },
};

const ACTION_LABEL: Record<StampAction, string> = {
  stamp: "ปั๊มแต้ม",
  redeem: "แลกของฟรี",
  adjust: "ปรับแต้ม",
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

const QR_PATTERN = /^JAGUARSPK\|M\|.+/i;

export function formatThaiPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const rawDigits = phone.replace(/\D/g, "");
  const digits = rawDigits.length === 11 && rawDigits.startsWith("66") ? `0${rawDigits.slice(2)}` : rawDigits;
  if (digits.length === 10 && digits.startsWith("0")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export function cleanThaiPhoneInput(raw: string): string | null {
  const s = raw.trim();
  if (!s || !/^[\d\s+\-().]+$/.test(s)) return null;
  const d = s.replace(/\D/g, "");
  const normalized = d.startsWith("66") && d.length === 11 ? `0${d.slice(2)}` : d;
  return /^0\d{9}$/.test(normalized) ? normalized : null;
}

export function buildPageWindow(current: number, totalPages: number): Array<number | "left" | "right"> {
  if (!Number.isFinite(totalPages) || totalPages <= 1) {
    return [1];
  }
  const total = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Number.isFinite(current) ? Math.floor(current) : 1;
  const cur = Math.min(total, Math.max(1, safeCurrent));
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "left" | "right"> = [1];
  let start = Math.max(2, cur - 1);
  let end = Math.min(total - 1, cur + 1);
  if (cur <= 3) {
    start = 2;
    end = 4;
  } else if (cur >= total - 2) {
    start = total - 3;
    end = total - 1;
  }
  if (start > 2) pages.push("left");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("right");
  pages.push(total);
  return pages;
}

export function formatBangkokTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(11, 16) || "—";
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(d);
  } catch {
    return iso.slice(11, 16) || "—";
  }
}

type EditableMemberTarget = {
  userId: string;
  displayName: string;
  nickname: string | null;
  phone: string | null;
  note: string | null;
  vipTag: string | null;
  kratomPoints: number;
  cannabisPoints: number;
};

export interface StaffMemberConsoleProps {
  token: string;
  role: "staff" | "owner";
  staffName: string;
  onStaffNameChange: (name: string) => void;
  onError: (e: unknown) => void;
  setToast: (t: { msg: string; error?: boolean } | null) => void;
  selectedLookupKey?: string | null;
  pickSeq?: number;
  onPickConsumed?: () => void;
  initialPage?: number;
}

function queryKeyOf(
  token: string,
  q: string,
  page: number,
  filter: MemberSearchFilter,
  sort: MemberSearchSort,
  hideTest: boolean,
) {
  return `${token}\0${q}\0${page}\0${filter}\0${sort}\0${hideTest ? "1" : "0"}`;
}

export function StaffMemberConsole({
  token,
  role,
  staffName,
  onStaffNameChange,
  onError,
  setToast,
  selectedLookupKey,
  pickSeq,
  onPickConsumed,
  initialPage,
}: StaffMemberConsoleProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<MemberSearchFilter>("all");
  const [sort, setSort] = useState<MemberSearchSort>("recent");
  const [hideTest, setHideTest] = useState(false);
  const [purgingTest, setPurgingTest] = useState(false);
  const [page, setPage] = useState<number>(() =>
    initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1,
  );

  const [directory, setDirectory] = useState<MemberSearchResult | null>(null);
  const [listLoading, setListLoading] = useState(true);

  const [selected, setSelected] = useState<StaffMemberView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [editTarget, setEditTarget] = useState<EditableMemberTarget | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);

  const listReqSeqRef = useRef(0);
  const lookupReqSeqRef = useRef(0);
  const stampActionLockRef = useRef(false);
  const lastLoadedKeyRef = useRef<string | null>(null);
  const lastConsumedPickRef = useRef<string | null>(null);
  const prevInitialPageRef = useRef<number | undefined>(initialPage);
  const debounceTimerRef = useRef<number | null>(null);
  const detailSectionRef = useRef<HTMLDivElement>(null);

  const onErrorRef = useRef(onError);
  const setToastRef = useRef(setToast);
  const onPickConsumedRef = useRef(onPickConsumed);
  onErrorRef.current = onError;
  setToastRef.current = setToast;
  onPickConsumedRef.current = onPickConsumed;

  useEffect(() => {
    unlockSfx();
  }, []);

  // Sync URL ?page= changes on client-side navigation without fighting server-clamped res.page
  useEffect(() => {
    if (prevInitialPageRef.current === initialPage) return;
    prevInitialPageRef.current = initialPage;
    setPage(initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1);
  }, [initialPage]);

  // Debounce live search input (220ms) while clearing immediately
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
      hideTest?: boolean;
      silent?: boolean;
      force?: boolean;
    }): Promise<MemberSearchResult | null> => {
      if (!token) return null;
      const targetQ = opts?.q ?? debouncedQuery;
      const targetPage = opts?.page ?? page;
      const targetFilter = opts?.filter ?? filter;
      const targetSort = opts?.sort ?? sort;
      const targetHideTest = opts?.hideTest ?? hideTest;
      const key = queryKeyOf(token, targetQ, targetPage, targetFilter, targetSort, targetHideTest);
      if (!opts?.force && lastLoadedKeyRef.current === key) {
        return null;
      }

      lastLoadedKeyRef.current = key;
      const seq = ++listReqSeqRef.current;
      if (!opts?.silent) setListLoading(true);
      try {
        const res = await staffSearchMembers({
          data: {
            token,
            q: targetQ,
            page: targetPage,
            pageSize: MEMBER_PAGE_SIZE,
            filter: targetFilter,
            sort: targetSort,
            hideTest: targetHideTest,
          },
        });
        if (seq !== listReqSeqRef.current) return null;
        lastLoadedKeyRef.current = queryKeyOf(token, targetQ, res.page, targetFilter, targetSort, targetHideTest);
        setDirectory(res);
        if (res.page !== targetPage) {
          setPage(res.page);
        }
        return res;
      } catch (e) {
        if (seq !== listReqSeqRef.current) return null;
        lastLoadedKeyRef.current = null;
        const msg = e instanceof Error ? e.message : "";
        if (!opts?.silent || msg.includes("PIN ใหม่")) {
          onErrorRef.current(e);
        }
        return null;
      } finally {
        if (seq === listReqSeqRef.current) {
          setListLoading(false);
        }
      }
    },
    [token, debouncedQuery, page, filter, sort, hideTest],
  );

  // Fetch directory whenever query / page / filter / sort changes
  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const scrollToDetail = useCallback(() => {
    window.setTimeout(() => {
      detailSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  }, []);

  const loadMember = useCallback(
    async (rawCode: string, opts?: { scroll?: boolean }) => {
      const parsed = parseMemberCode(rawCode);
      if (!parsed) {
        playSfx("error");
        setToastRef.current({ msg: "กรอกชื่อเล่น เบอร์โทร หรือรหัส 6 หลัก", error: true });
        return;
      }
      const seq = ++lookupReqSeqRef.current;
      setDetailLoading(true);
      try {
        const found = await staffLookup({ data: { token, code: parsed } });
        if (seq !== lookupReqSeqRef.current) return;
        setSelected(found);
        if (opts?.scroll) scrollToDetail();
      } catch (e) {
        if (seq !== lookupReqSeqRef.current) return;
        onErrorRef.current(e);
      } finally {
        if (seq === lookupReqSeqRef.current) {
          setDetailLoading(false);
        }
      }
    },
    [token, scrollToDetail],
  );

  // External jump trigger (e.g. Executive Top Members / VIP Radar / URL ?pick=)
  useEffect(() => {
    const clean = selectedLookupKey?.trim();
    if (!clean) return;
    const pickId = `${clean}\0${pickSeq ?? 0}`;
    if (lastConsumedPickRef.current === pickId) return;
    lastConsumedPickRef.current = pickId;
    void loadMember(clean, { scroll: true });
    onPickConsumedRef.current?.();
  }, [selectedLookupKey, pickSeq, loadMember]);

  const patchDirectoryRow = useCallback((updated: StaffMemberView, deltaStamps = 0, deltaRedeem = 0) => {
    setDirectory((prev) => {
      if (!prev) return prev;
      let changed = false;
      const items = prev.items.map((row) => {
        const match =
          (updated.userId && row.userId === updated.userId) ||
          row.qrKey === updated.qrKey ||
          (updated.phone && row.phone === updated.phone);
        if (!match) return row;
        changed = true;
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
          totalStamps: Math.max(0, row.totalStamps + deltaStamps),
          redeemCount: Math.max(0, row.redeemCount + deltaRedeem),
          lastStampAt: deltaStamps !== 0 || deltaRedeem !== 0 ? new Date().toISOString() : row.lastStampAt,
        };
      });
      return changed ? { ...prev, items } : prev;
    });
  }, []);

  const executeStampAction = useCallback(
    async (
      lookupCode: string,
      kind: StampKind,
      action: StampAction,
      count: number,
      busyKey: string,
      targetUserId?: string,
    ) => {
      if (stampActionLockRef.current) return;
      stampActionLockRef.current = true;
      unlockSfx();
      setBusyAction(busyKey);
      try {
        const next = await staffApply({
          data: {
            token,
            code: lookupCode,
            kind,
            action,
            count,
            staffLabel: staffName,
          },
        });

        const nextPoints = next.balances[kind];
        if (action === "redeem") {
          playSfx("vipFanfare");
        } else if (action === "stamp") {
          playSfx(nextPoints >= STAMP_GOAL ? "vipFanfare" : "stamp");
        } else {
          playSfx("remove");
        }

        const deltaStamps = action === "stamp" ? count : 0;
        const deltaRedeem = action === "redeem" ? 1 : 0;

        setSelected((prev) => {
          if (!prev) return prev;
          const sameMember =
            (targetUserId && prev.userId === targetUserId) ||
            (next.userId && prev.userId === next.userId) ||
            prev.qrKey === next.qrKey;
          return sameMember ? next : prev;
        });

        patchDirectoryRow(next, deltaStamps, deltaRedeem);

        setToastRef.current({
          msg:
            action === "stamp"
              ? `${next.memberCode} · ปั๊ม +${count} ${KIND_META[kind].shortLabel} → ${nextPoints}/${STAMP_GOAL}${nextPoints >= STAMP_GOAL ? " ครบ 10 พร้อมแลกฟรี!" : ""}`
              : action === "redeem"
                ? `${next.memberCode} · แลกของฟรีแล้ว (${KIND_META[kind].shortLabel} เริ่มรอบใหม่)`
                : `${next.memberCode} · ปรับแต้ม −1 ${KIND_META[kind].shortLabel} → ${nextPoints}/${STAMP_GOAL}`,
        });

        void fetchMembers({ silent: true, force: true });
      } catch (e) {
        onErrorRef.current(e);
      } finally {
        stampActionLockRef.current = false;
        setBusyAction(null);
      }
    },
    [token, staffName, patchDirectoryRow, fetchMembers],
  );

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    unlockSfx();
    playSfx("tap");
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const trimmed = searchInput.trim();
    if (QR_PATTERN.test(trimmed)) {
      const parsed = parseMemberCode(trimmed) ?? "";
      setSearchInput(parsed);
      setDebouncedQuery(parsed);
      setPage(1);
      void fetchMembers({ q: parsed, page: 1, force: true });
      await loadMember(trimmed, { scroll: true });
      return;
    }

    setDebouncedQuery(trimmed);
    setPage(1);
    const res = await fetchMembers({ q: trimmed, page: 1, force: true });
    if (res && trimmed && res.total === 1 && res.items[0]) {
      void loadMember(res.items[0].lookupKey, { scroll: false });
    }
  };

  const handleFilterChange = (nextFilter: MemberSearchFilter) => {
    if (nextFilter === filter) return;
    unlockSfx();
    playSfx("tap");
    setFilter(nextFilter);
    setPage(1);
  };

  const handleSortChange = (nextSort: MemberSearchSort) => {
    if (nextSort === sort) return;
    unlockSfx();
    playSfx("tap");
    setSort(nextSort);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const maxPage = directory?.totalPages ?? 1;
    const clamped = Math.min(maxPage, Math.max(1, nextPage));
    if (clamped === page || listLoading) return;
    unlockSfx();
    playSfx("tap");
    setPage(clamped);
  };

  const handleClearSearch = () => {
    unlockSfx();
    playSfx("tap");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
  };

  const handleRefresh = () => {
    unlockSfx();
    playSfx("tap");
    void fetchMembers({ force: true });
    if (selected) {
      void loadMember(selected.phone || selected.userId || selected.qrKey);
    }
  };

  const handleToggleHideTest = () => {
    unlockSfx();
    playSfx("tap");
    setHideTest((prev) => !prev);
    setPage(1);
  };

  const handlePurgeTestAccounts = async () => {
    if (role !== "owner" || purgingTest) return;
    const testCount = directory?.counts.testAccounts ?? 0;
    if (testCount <= 0) return;
    if (!window.confirm(`ยืนยันลบบัญชีทดสอบทั้งหมด (${testCount} บัญชี) ออกจากฐานข้อมูลสมาชิกจริง?`)) {
      return;
    }
    unlockSfx();
    setPurgingTest(true);
    try {
      const res = await staffPurgeTestMembers({ data: { token } });
      playSfx("save");
      setToast({
        msg:
          res.deletedCount > 0
            ? `ลบบัญชีทดสอบแล้ว ${res.deletedCount} บัญชี`
            : "ไม่พบบัญชีทดสอบที่ต้องลบ",
      });
      if (selected && res.deletedNames.includes(selected.memberCode)) {
        setSelected(null);
      }
      await fetchMembers({ page: 1, force: true });
    } catch (e) {
      onError(e);
    } finally {
      setPurgingTest(false);
    }
  };

  const openEditFromRow = (row: StaffMemberRow) => {
    unlockSfx();
    playSfx("tap");
    setEditTarget({
      userId: row.userId,
      displayName: row.displayName,
      nickname: row.nickname,
      phone: row.phone,
      note: row.note,
      vipTag: row.vipTag,
      kratomPoints: row.kratomPoints,
      cannabisPoints: row.cannabisPoints,
    });
  };

  const openEditFromSelected = (member: StaffMemberView) => {
    if (!member.userId) return;
    unlockSfx();
    playSfx("tap");
    setEditTarget({
      userId: member.userId,
      displayName: member.nickname || member.phone || member.memberCode,
      nickname: member.nickname,
      phone: member.phone,
      note: member.note ?? null,
      vipTag: member.vipTag ?? null,
      kratomPoints: member.balances.kratom,
      cannabisPoints: member.balances.cannabis,
    });
  };

  const counts = directory?.counts ?? { all: 0, nearVip: 0, readyFree: 0, testAccounts: 0 };
  const testAccountCount = counts.testAccounts ?? 0;
  const items = directory?.items ?? [];
  const total = directory?.total ?? 0;
  const curPage = directory?.page ?? page;
  const totalPages = directory?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (curPage - 1) * MEMBER_PAGE_SIZE + 1;
  const endIdx = total === 0 ? 0 : Math.min(total, startIdx + items.length - 1);
  const pageWindow = useMemo(() => buildPageWindow(curPage, totalPages), [curPage, totalPages]);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-member-console">
      <MedallionSectionHeader
        icon="/icons/3d/ui-stamp.webp"
        className="min-w-0"
        title="สมาชิก & ตอกบัตรสะสมแต้ม"
        subtitle="แสดง 10 รายการต่อหน้า · ปั๊มแต้ม 1 แตะ · คัดกรองบัญชีทดสอบ"
        badge={directory ? `${counts.all.toLocaleString("th-TH")} คน` : "กำลังโหลด"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="staff-open-register"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setRegisterOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
            >
              <BadgeIcon name="ui-plus" size="xs" />
              <span>สมัครสมาชิกใหม่</span>
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={listLoading}
              aria-label="รีเฟรชรายชื่อสมาชิก"
              title="รีเฟรชรายชื่อสมาชิก"
              className="jg-medallion-btn disabled:opacity-50"
            >
              <BadgeIcon name="ui-refresh" size="lg" className={listLoading ? "animate-spin" : ""} />
            </button>
          </div>
        }
      />

      {/* Search, Staff Shift Name, QR Scanner & Segmented Filter Toolbar */}
      <div className="fy-card grid min-w-0 grid-cols-1 gap-3 p-4">
        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium text-[#94A3B8]">
            <span>พนักงานผู้ทำรายการ (บันทึกชื่อลงประวัติแต้มทุกครั้ง)</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <BadgeIcon name="ui-shift" size="xs" />
              </span>
              <input
                id="staff-name"
                value={staffName}
                maxLength={40}
                placeholder="เช่น บอส / กะดึก"
                onChange={(e) => onStaffNameChange(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[#060B08] pl-9 pr-3.5 text-base text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
              />
            </div>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              id="staff-scan"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setScanning((s) => !s);
              }}
              className="jg-clean-btn w-full !min-h-[42px] !border-[#A6FF00]/50 px-4 !text-xs !text-[#A6FF00] sm:w-auto"
            >
              <BadgeIcon name="ui-qr-scan" size="sm" />
              <span>{scanning ? "ปิดกล้อง QR" : "สแกน QR ลูกค้า"}</span>
            </button>
          </div>
        </div>

        {scanning && (
          <QrCameraScanner
            onCode={(text) => {
              playSfx("tap");
              setScanning(false);
              void loadMember(text, { scroll: true });
            }}
            onClose={() => {
              playSfx("tap");
              setScanning(false);
            }}
            onError={(msg) => {
              playSfx("error");
              setScanning(false);
              setToast({ msg, error: true });
            }}
          />
        )}

        <form className="flex min-w-0 flex-col gap-2 sm:flex-row" onSubmit={(e) => void handleSearchSubmit(e)}>
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <BadgeIcon name="ui-search" size="xs" />
            </span>
            <input
              id="staff-code"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาชื่อเล่น เบอร์โทร หรือหมายเหตุ..."
              aria-label="ค้นหาชื่อเล่น เบอร์โทร หรือหมายเหตุสมาชิก"
              autoComplete="off"
              className="min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[#060B08] pl-9 pr-10 text-base text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="ล้างคำค้นหา"
                onClick={handleClearSearch}
                className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[#94A3B8] hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="เรียงลำดับรายชื่อสมาชิก"
              value={sort}
              onChange={(e) => handleSortChange(e.target.value as MemberSearchSort)}
              className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[var(--fy-border)] bg-[#060B08] px-3.5 text-base font-semibold text-white focus:border-[#A6FF00] focus:outline-none sm:w-auto sm:flex-none sm:text-xs"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#0C1510] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              id="staff-lookup"
              disabled={listLoading && !directory}
              className="jg-clean-btn shrink-0 !min-h-[42px] px-4 !text-xs"
            >
              {listLoading ? <Loader2 size={14} className="animate-spin text-[#A6FF00]" /> : "ค้นหา"}
            </button>
          </div>
        </form>

        {/* Segmented VIP Filter Pills + Test Account Hygiene Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-1 sm:w-fit [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    active
                      ? "bg-[#A6FF00] text-[#050816]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <span>{opt.label}</span>
                  {typeof badgeCount === "number" && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? "font-extrabold text-[#050816]" : "opacity-75"
                      }`}
                    >
                      {badgeCount.toLocaleString("th-TH")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="staff-toggle-hide-test"
              aria-pressed={hideTest}
              onClick={handleToggleHideTest}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition active:scale-95 ${
                hideTest
                  ? "border-[#FFC400]/60 bg-[#FFC400] text-[#050816]"
                  : "border-[#94A3B8]/30 bg-[#111D16] text-[#94A3B8] hover:text-white"
              }`}
            >
              <BadgeIcon name="ui-eye" size="xs" />
              <span>{hideTest ? "กำลังซ่อนบัญชีทดสอบ" : "ซ่อนบัญชีทดสอบ"}</span>
              {testAccountCount > 0 && (
                <span className="rounded-full bg-black/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {testAccountCount}
                </span>
              )}
            </button>

            {role === "owner" && testAccountCount > 0 && (
              <button
                type="button"
                id="staff-purge-test-btn"
                disabled={purgingTest}
                onClick={() => void handlePurgeTestAccounts()}
                className="jg-clean-btn-danger !min-h-[36px] px-3 !text-xs disabled:opacity-50"
              >
                {purgingTest ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <BadgeIcon name="ui-trash-red" size="xs" />
                )}
                <span>ลบบัญชีทดสอบ ({testAccountCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Responsive Split: 10-Per-Page Directory (Left) + Selected Stamp Card Panel (Right) */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] lg:items-start">
        {/* 10/Page Member Directory */}
        <section className="fy-card grid min-w-0 grid-cols-1 gap-3 p-4" id="staff-member-directory">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                รายชื่อสมาชิก ({MEMBER_PAGE_SIZE} รายการต่อหน้า)
              </h2>
              <p className="text-xs tabular-nums text-[#94A3B8]">
                {listLoading && !directory
                  ? "กำลังโหลดรายชื่อสมาชิก..."
                  : total > 0
                    ? `หน้า ${curPage} / ${totalPages} · แสดง ${startIdx}–${endIdx} จาก ${total.toLocaleString("th-TH")} คน`
                    : debouncedQuery
                      ? `ไม่พบสมาชิกที่ตรงกับ “${debouncedQuery}”`
                      : "ยังไม่มีสมาชิกในเงื่อนไขนี้"}
              </p>
            </div>
            {listLoading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A6FF00]">
                <Loader2 size={13} className="animate-spin" /> กำลังอัปเดต
              </span>
            )}
          </div>

          {listLoading && !directory ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#94A3B8]">
              <Loader2 size={16} className="animate-spin text-[#A6FF00]" /> กำลังโหลดรายชื่อสมาชิก...
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--fy-border)] py-10 text-center">
              <img
                src="/brand/mascot/3064.png"
                alt="ไม่พบสมาชิก"
                className="h-20 w-20 object-contain"
              />
              <div className="grid min-w-0 grid-cols-1 gap-1">
                <p className="text-sm font-semibold text-white">ไม่พบสมาชิกที่ตรงกับตัวกรอง</p>
                <p className="text-xs text-[#94A3B8]">
                  ลองเปลี่ยนคำค้นหา ล้างตัวกรอง หรือสมัครสมาชิกใหม่ให้ลูกค้าหน้าเคาน์เตอร์
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(debouncedQuery || filter !== "all" || hideTest) && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      setSearchInput("");
                      setDebouncedQuery("");
                      setFilter("all");
                      setHideTest(false);
                      setPage(1);
                    }}
                    className="jg-clean-btn !min-h-[38px] px-4 !text-xs"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setRegisterOpen(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816]"
                >
                  <BadgeIcon name="ui-plus" size="xs" /> สมัครสมาชิกใหม่
                </button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--fy-border)] overflow-hidden rounded-2xl border border-[var(--fy-border)]" id="staff-member-list">
              {items.map((row) => {
                const isSelected = Boolean(
                  selected &&
                    ((selected.userId && selected.userId === row.userId) ||
                      selected.qrKey === row.qrKey ||
                      (row.phone && selected.phone === row.phone)),
                );
                const kratomFull = row.kratomPoints >= STAMP_GOAL;
                const cannabisFull = row.cannabisPoints >= STAMP_GOAL;
                const kratomAction: StampAction = kratomFull ? "redeem" : "stamp";
                const cannabisAction: StampAction = cannabisFull ? "redeem" : "stamp";
                const kratomBusyKey = `row-${row.userId}-kratom-${kratomAction}`;
                const cannabisBusyKey = `row-${row.userId}-cannabis-${cannabisAction}`;

                return (
                  <li
                    key={row.userId}
                    data-member-row={row.userId}
                    className={`flex min-w-0 flex-col gap-2.5 px-3.5 py-3 transition lg:flex-row lg:items-center lg:justify-between ${
                      isSelected
                        ? "bg-[#0D1F10]"
                        : "bg-[#0C1510] hover:bg-[#111D16]"
                    }`}
                  >
                    {/* Left: Avatar Initial + Name + Phone + VIP Tag + Test Badge */}
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#00A651]/40 bg-[#060B08] text-xs font-bold text-[#A6FF00]">
                        {row.displayName.trim().charAt(0).toUpperCase() || "ส"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <p
                            data-member-name
                            className="min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-sm font-semibold leading-tight text-white"
                          >
                            {row.displayName}
                          </p>
                          {row.isTest && (
                            <span className="inline-flex items-center rounded-full border border-[#EF4444]/40 bg-[#1F0D0D] px-2 py-0.5 text-[10px] font-bold text-[#FCA5A5]">
                              บัญชีทดสอบ
                            </span>
                          )}
                          {row.vipTag && (
                            <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-[#FFC400]/35 bg-[#FFC400]/12 px-2 py-0.5 text-[10px] font-semibold text-[#FFC400]">
                              <BadgeIcon name="ui-crown" size="xs" />
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{row.vipTag}</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-[#94A3B8]">
                          {row.phone ? formatThaiPhone(row.phone) : row.memberCode}
                          {row.totalStamps > 0
                            ? ` · สะสม ${row.totalStamps.toLocaleString("th-TH")} แต้ม`
                            : ""}
                          {row.note ? ` · ${row.note}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Right: Dual 3D Quick-Stamp Pills (pt-plus-neon / pt-plus-gold) + Open Card + Edit */}
                    <div className="flex flex-wrap items-center justify-between gap-2 lg:shrink-0 lg:justify-end">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Kratom quick stamp */}
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#00A651]/35 bg-[#060B08] py-0.5 pl-2.5 pr-1">
                          <span className="text-[11px] font-medium text-[#94A3B8]">น้ำ</span>
                          <span className="font-mono text-xs font-bold tabular-nums text-[#A6FF00]">
                            {row.kratomPoints}/{STAMP_GOAL}
                          </span>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void executeStampAction(
                                row.lookupKey,
                                "kratom",
                                kratomAction,
                                1,
                                kratomBusyKey,
                                row.userId,
                              )
                            }
                            aria-label={
                              kratomFull
                                ? `แลกฟรีบัตรน้ำกระท่อมให้ ${row.displayName}`
                                : `ปั๊ม +1 บัตรน้ำกระท่อมให้ ${row.displayName}`
                            }
                            className={
                              kratomFull
                                ? "inline-flex min-h-[34px] min-w-[54px] items-center justify-center rounded-lg bg-[#FFC400] px-2.5 text-[11px] font-extrabold text-[#050816] transition active:scale-95 disabled:opacity-50"
                                : "inline-flex size-10 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50"
                            }
                          >
                            {busyAction === kratomBusyKey ? (
                              <Loader2 size={14} className="animate-spin text-[#A6FF00]" />
                            ) : kratomFull ? (
                              "แลกฟรี"
                            ) : (
                              <BadgeIcon name="pt-plus-neon" size="md" />
                            )}
                          </button>
                        </div>

                        {/* Cannabis quick stamp */}
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFC400]/25 bg-[#060B08] py-0.5 pl-2.5 pr-1">
                          <span className="text-[11px] font-medium text-[#94A3B8]">ดอก</span>
                          <span className="font-mono text-xs font-bold tabular-nums text-[#FFC400]">
                            {row.cannabisPoints}/{STAMP_GOAL}
                          </span>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void executeStampAction(
                                row.lookupKey,
                                "cannabis",
                                cannabisAction,
                                1,
                                cannabisBusyKey,
                                row.userId,
                              )
                            }
                            aria-label={
                              cannabisFull
                                ? `แลกฟรีบัตรกัญชาให้ ${row.displayName}`
                                : `ปั๊ม +1 บัตรกัญชาให้ ${row.displayName}`
                            }
                            className={
                              cannabisFull
                                ? "inline-flex min-h-[34px] min-w-[54px] items-center justify-center rounded-lg bg-[#FFC400] px-2.5 text-[11px] font-extrabold text-[#050816] transition active:scale-95 disabled:opacity-50"
                                : "inline-flex size-10 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50"
                            }
                          >
                            {busyAction === cannabisBusyKey ? (
                              <Loader2 size={14} className="animate-spin text-[#FFC400]" />
                            ) : cannabisFull ? (
                              "แลกฟรี"
                            ) : (
                              <BadgeIcon name="pt-plus-gold" size="md" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            void loadMember(row.lookupKey, { scroll: true });
                          }}
                          className="jg-clean-btn !min-h-[38px] !px-3 !text-xs"
                        >
                          <BadgeIcon name="ui-stamp" size="xs" />
                          <span>บัตร</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditFromRow(row)}
                          className="jg-medallion-btn"
                          aria-label={`แก้ไข ${row.displayName}`}
                          title={`แก้ไข ${row.displayName}`}
                        >
                          <BadgeIcon name="ui-edit" size="md" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Pagination Bar */}
          <nav
            id="staff-member-pagination"
            aria-label="แบ่งหน้าสมาชิก"
            className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs tabular-nums text-[#94A3B8]">
              {listLoading && !directory
                ? "กำลังโหลดข้อมูล..."
                : total > 0
                  ? `หน้า ${curPage} / ${totalPages} · ${total.toLocaleString("th-TH")} คน`
                  : `0 คน`}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={curPage <= 1 || listLoading}
                onClick={() => handlePageChange(curPage - 1)}
                className="jg-clean-btn !min-h-[38px] px-3 !text-xs disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                <span>ก่อนหน้า</span>
              </button>

              {pageWindow.map((entry) =>
                typeof entry === "number" ? (
                  <button
                    key={entry}
                    type="button"
                    disabled={listLoading}
                    aria-current={entry === curPage ? "page" : undefined}
                    onClick={() => handlePageChange(entry)}
                    className={`inline-flex size-9 items-center justify-center rounded-xl font-mono text-xs font-bold tabular-nums transition ${
                      entry === curPage
                        ? "bg-[#A6FF00] text-[#050816]"
                        : "border border-[var(--fy-border)] bg-[#111D16] text-white hover:border-[#00A651]/60"
                    }`}
                  >
                    {entry}
                  </button>
                ) : (
                  <span
                    key={entry}
                    aria-hidden="true"
                    className="inline-flex size-8 items-center justify-center text-xs text-[#94A3B8]"
                  >
                    …
                  </span>
                ),
              )}

              <button
                type="button"
                disabled={curPage >= totalPages || listLoading}
                onClick={() => handlePageChange(curPage + 1)}
                className="jg-clean-btn !min-h-[38px] px-3 !text-xs disabled:opacity-40"
              >
                <span>ถัดไป</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </nav>
        </section>

        {/* Right Sticky Column: Selected Member Dual Stamp Card Panel */}
        <div ref={detailSectionRef} className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-20">
          {detailLoading && !selected ? (
            <div className="fy-card flex items-center justify-center gap-2 py-14 text-xs text-[#94A3B8]">
              <Loader2 size={16} className="animate-spin text-[#A6FF00]" /> กำลังเปิดบัตรสมาชิก...
            </div>
          ) : selected ? (
            <div className="grid min-w-0 grid-cols-1 gap-3" id="staff-member">
              {/* Selected Member Header */}
              <div className="fy-card grid min-w-0 grid-cols-1 gap-2 p-4">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[#A6FF00]">
                      บัตรสะสมแต้มลูกค้า
                    </p>
                    <p
                      className="min-w-0 break-words [overflow-wrap:anywhere] text-base font-bold text-white"
                      id="staff-member-code"
                    >
                      {selected.memberCode}
                    </p>
                    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                      {selected.phone && (
                        <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
                          {formatThaiPhone(selected.phone)}
                        </span>
                      )}
                      {selected.vipTag && (
                        <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-[#FFC400]/35 bg-[#FFC400]/12 px-2 py-0.5 text-[10px] font-semibold text-[#FFC400]">
                          <BadgeIcon name="ui-crown" size="xs" />
                          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{selected.vipTag}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {selected.userId && (
                      <button
                        type="button"
                        onClick={() => openEditFromSelected(selected)}
                        aria-label="แก้ไขข้อมูลสมาชิกนี้"
                        title="แก้ไขข้อมูลสมาชิกนี้"
                        className="jg-medallion-btn"
                      >
                        <BadgeIcon name="ui-edit" size="md" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="ปิดหน้าต่างตอกบัตรสมาชิกนี้"
                      title="ปิดหน้าต่างตอกบัตร"
                      onClick={() => {
                        playSfx("tap");
                        setSelected(null);
                      }}
                      className="jg-medallion-btn"
                    >
                      <BadgeIcon name="ui-close" size="md" />
                    </button>
                  </div>
                </div>
                {selected.note && (
                  <p className="min-w-0 break-words [overflow-wrap:anywhere] rounded-xl bg-[#060B08] px-3 py-1.5 text-xs text-[#94A3B8]">
                    หมายเหตุ: <span className="text-white">{selected.note}</span>
                  </p>
                )}
              </div>

              {/* Dual Stamp Cards */}
              {KINDS.map((kind) => (
                <StampKindCard
                  key={`${selected.userId ?? selected.qrKey}-${kind}`}
                  kind={kind}
                  points={selected.balances[kind]}
                  busyAction={busyAction}
                  onApply={(action, count = 1) =>
                    executeStampAction(
                      selected.phone || selected.userId || selected.qrKey,
                      kind,
                      action,
                      count,
                      `card-${kind}-${action}`,
                      selected.userId,
                    )
                  }
                />
              ))}

              {/* Recent Stamp History */}
              <div className="fy-card min-w-0 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#94A3B8]">ประวัติแต้มล่าสุด (พร้อมชื่อพนักงาน)</p>
                  {detailLoading && <Loader2 size={14} className="animate-spin text-[#A6FF00]" />}
                </div>
                {selected.history.length === 0 ? (
                  <p className="mt-2 text-xs text-[#94A3B8]" id="staff-history">
                    ยังไม่มีประวัติปั๊มแต้ม
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-[var(--fy-border)] text-xs" id="staff-history">
                    {selected.history.map((h) => (
                      <li key={h.id} className="flex min-w-0 items-center justify-between gap-2 py-2">
                        <span className="min-w-0 break-words [overflow-wrap:anywhere] text-white">
                          <b className="font-semibold">{ACTION_LABEL[h.action]}</b>{" "}
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              h.delta > 0
                                ? "text-[#A6FF00]"
                                : h.action === "redeem"
                                  ? "text-[#FFC400]"
                                  : "text-[#EF4444]"
                            }`}
                          >
                            {h.delta > 0 ? `+${h.delta}` : h.delta}
                          </span>{" "}
                          · {KIND_META[h.kind].shortLabel}
                          {h.staffLabel ? (
                            <span className="text-[#94A3B8]"> · {h.staffLabel}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#94A3B8]">
                          {formatBangkokTime(h.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="fy-card flex flex-col items-center justify-center gap-2.5 px-5 py-12 text-center">
              <BadgeIcon name="ui-stamp" size="lg" />
              <p className="text-sm font-semibold text-white">เลือกสมาชิกเพื่อเปิดบัตรสะสมแต้ม</p>
              <p className="max-w-xs text-xs text-[#94A3B8]">
                กดปุ่มเหรียญ +1 ในรายชื่อเพื่อปั๊มด่วน หรือกด “บัตร” เพื่อดูรายละเอียดและประวัติย้อนหลัง
              </p>
            </div>
          )}
        </div>
      </div>

      {editTarget && (
        <EditMemberModal
          token={token}
          role={role}
          staffName={staffName}
          target={editTarget}
          onClose={() => setEditTarget(null)}
          onError={onError}
          onSaved={(updated) => {
            playSfx("save");
            setEditTarget(null);
            setSelected((prev) => {
              if (!prev) return prev;
              const match =
                (updated.userId && prev.userId === updated.userId) ||
                prev.qrKey === updated.qrKey ||
                (editTarget.userId && prev.userId === editTarget.userId);
              return match ? updated : prev;
            });
            patchDirectoryRow(updated, 0, 0);
            void fetchMembers({ silent: true, force: true });
            setToast({ msg: `บันทึกข้อมูลสมาชิก “${updated.memberCode}” เรียบร้อยแล้ว` });
          }}
        />
      )}

      {registerOpen && (
        <RegisterMemberModal
          token={token}
          staffName={staffName}
          onClose={(scrollToCard) => {
            setRegisterOpen(false);
            if (scrollToCard) scrollToDetail();
          }}
          onError={onError}
          onCreated={(member) => {
            playSfx("vipFanfare");
            setSelected(member);
            setFilter("all");
            setSearchInput("");
            setDebouncedQuery("");
            setPage(1);
            void fetchMembers({ q: "", page: 1, filter: "all", silent: true, force: true });
            setToast({ msg: `สมัครสมาชิกใหม่ “${member.memberCode}” เรียบร้อยแล้ว` });
          }}
        />
      )}
    </div>
  );
}

function StampKindCard({
  kind,
  points,
  busyAction,
  onApply,
}: {
  kind: StampKind;
  points: number;
  busyAction: string | null;
  onApply: (action: StampAction, count?: number) => Promise<void>;
}) {
  const [count, setCount] = useState(1);
  const room = Math.max(0, STAMP_GOAL - points);
  const full = points >= STAMP_GOAL;
  const meta = KIND_META[kind];
  const plusBadge = kind === "kratom" ? "pt-plus-neon" : "pt-plus-gold";

  useEffect(() => {
    if (room > 0 && count > room) {
      setCount(1);
    }
  }, [room, count]);

  const safeCount = Math.min(count, Math.max(1, room));

  return (
    <section className="fy-card grid min-w-0 gap-3.5 p-4" id={`panel-${kind}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <img src={meta.icon} alt="" className="size-6 shrink-0 object-contain" />
          <p className="truncate text-sm font-bold text-white">{meta.label}</p>
          {full && <BrandStatusBadge kind="ready" size="xs" alt="ครบ 10/10 พร้อมแลกฟรี" />}
        </div>
        <p
          className={`shrink-0 font-mono text-base font-bold tabular-nums ${
            kind === "kratom" ? "text-[#A6FF00]" : "text-[#FFC400]"
          }`}
          id={`points-${kind}`}
        >
          {points}/{STAMP_GOAL}
        </p>
      </div>

      {/* 10-Segment Stamp Progress Grid */}
      <div className="grid grid-cols-10 gap-1" aria-hidden="true">
        {Array.from({ length: STAMP_GOAL }, (_, i) => (
          <span
            key={i}
            className={`h-2 rounded-full transition-colors ${
              i < points
                ? kind === "kratom"
                  ? "bg-[#A6FF00]"
                  : "bg-[#FFC400]"
                : "bg-[#060B08] border border-white/10"
            }`}
          />
        ))}
      </div>

      {full ? (
        <div className="grid min-w-0 gap-2">
          <button
            type="button"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC400] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
            disabled={busyAction !== null}
            onClick={() => void onApply("redeem")}
            id={`redeem-${kind}`}
          >
            {busyAction === `card-${kind}-redeem` ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Gift size={15} />
            )}
            <span>แลกของฟรี 10/10 · รับฟรี 1 ชิ้น</span>
          </button>
          {kind === "kratom" && (
            <div className="flex justify-center">
              <BrandPngButton
                id="bottle-return-kratom"
                asset="bottle-return"
                size="md"
                disabled={busyAction !== null}
                loading={busyAction === `card-${kind}-redeem`}
                ariaLabel="คืนขวดเปล่า 10 ขวด แลกรับน้ำสมุนไพร 1 ลิตรฟรีทันที"
                onClick={() => void onApply("redeem")}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-2.5">
          {/* Quick +1 Stamp & 10-Bottle Return Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id={`quick-stamp-plus-${kind}`}
              disabled={busyAction !== null || room < 1}
              aria-label={`ปั๊มแต้ม +1 บัตร${meta.shortLabel}`}
              onClick={() => void onApply("stamp", 1)}
              className="jg-clean-btn !min-h-[42px] px-3.5 !text-xs"
            >
              {busyAction === `card-${kind}-stamp` ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <BadgeIcon name={plusBadge} size="sm" />
              )}
              <span>ปั๊มด่วน +1 ({meta.shortLabel})</span>
            </button>
            {kind === "kratom" && (
              <BrandPngButton
                id="bottle-return-kratom"
                asset="bottle-return"
                size="md"
                disabled={busyAction !== null}
                loading={busyAction === `card-${kind}-stamp`}
                ariaLabel="คืนขวดเปล่า 10 ขวด (เติมเต็ม 10/10 แต้มพร้อมแลกขวดฟรี)"
                onClick={() => void onApply("stamp", Math.max(1, room))}
              />
            )}
          </div>

          <div className="grid min-w-0 grid-cols-3 gap-1.5">
            {[1, 2, 3].map((quick) => (
              <button
                key={quick}
                type="button"
                disabled={busyAction !== null || quick > room}
                onClick={() => void onApply("stamp", quick)}
                className="jg-clean-btn !min-h-[38px] !px-2 !text-xs disabled:opacity-35"
              >
                {busyAction === `card-${kind}-stamp` ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <>
                    <BadgeIcon name={plusBadge} size="xs" />
                    <span>ปั๊ม +{quick}</span>
                  </>
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={count === n}
                disabled={n > room}
                onClick={() => {
                  playSfx("tap");
                  setCount(n);
                }}
                id={`count-${kind}-${n}`}
                className={`grid size-9 place-items-center rounded-xl font-mono text-xs font-bold tabular-nums transition disabled:opacity-35 ${
                  count === n
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "border border-[var(--fy-border)] bg-[#111D16] text-white"
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 disabled:opacity-40"
              disabled={busyAction !== null || safeCount > room}
              onClick={() => void onApply("stamp", safeCount)}
              id={`stamp-${kind}`}
            >
              {busyAction === `card-${kind}-stamp` ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <BadgeIcon name="ui-stamp" size="xs" />
              )}
              <span>ปั๊ม +{safeCount}</span>
            </button>
          </div>
        </div>
      )}

      {points > 0 && (
        <button
          type="button"
          className="inline-flex items-center gap-1 self-start text-xs font-medium text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-45"
          disabled={busyAction !== null}
          onClick={() => void onApply("adjust")}
          id={`adjust-${kind}`}
        >
          {busyAction === `card-${kind}-adjust` ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Minus size={13} />
          )}
          <span>หักออก −1 แต้ม (กรณีปั๊มผิด)</span>
        </button>
      )}
    </section>
  );
}

function EditMemberModal({
  token,
  role,
  staffName,
  target,
  onClose,
  onError,
  onSaved,
}: {
  token: string;
  role: "staff" | "owner";
  staffName: string;
  target: EditableMemberTarget;
  onClose: () => void;
  onError: (e: unknown) => void;
  onSaved: (updated: StaffMemberView) => void;
}) {
  const isOwner = role === "owner";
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
          staffLabel: staffName || undefined,
        },
      });
      onSaved(updated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "บันทึกข้อมูลไม่สำเร็จ";
      setLocalError(msg);
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      id="staff-edit-member-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-edit-member-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] outline-none sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          playSfx("tap");
          onClose();
        }
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-4 text-[var(--fy-fg)] shadow-2xl sm:rounded-2xl sm:p-5">
        <div className="flex items-start justify-between gap-2 border-b border-[var(--fy-border)] pb-3">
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
              <h3 id="staff-edit-member-title" className="truncate font-display text-base font-extrabold">
                แก้ไขข้อมูลสมาชิก
              </h3>
              <p className="truncate text-xs text-[var(--fy-fg-m)]">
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
            className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-0"
          >
            <X size={16} />
          </button>
        </div>

        <form className="mt-4 grid grid-cols-1 min-w-0 gap-3.5" onSubmit={(e) => void handleSubmit(e)}>
          {localError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {localError}
            </div>
          )}

          {/* Nickname */}
          <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
            <span>ชื่อเล่นสมาชิก (1–30 ตัวอักษร)</span>
            <input
              type="text"
              name="nickname"
              value={nickname}
              maxLength={30}
              placeholder="เช่น น้องปาล์ม"
              onChange={(e) => setNickname(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
            />
          </label>

          {/* VIP Tag presets + custom + clear */}
          <div className="grid grid-cols-1 min-w-0 gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--fy-fg-m)]">ป้าย VIP / แท็กลูกค้า</span>
              {vipTag && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setVipTag("");
                  }}
                  className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-rose-700 hover:underline dark:text-rose-300"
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
                    className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                      active
                        ? "border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200"
                        : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-amber-500/50"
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
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
            />
          </div>

          {/* Note */}
          <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
            <span>หมายเหตุสมาชิก (เช่น ชอบหวานน้อย / จุดส่งประจำ)</span>
            <textarea
              name="note"
              rows={3}
              value={note}
              maxLength={200}
              placeholder="เพิ่มบันทึกช่วยจำ (เว้นว่างเพื่อล้างหมายเหตุ)"
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[88px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
            />
          </label>

          {/* Phone (Owner-only editable, Staff read-only locked) */}
          <div className="grid grid-cols-1 min-w-0 gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--fy-fg-m)]">เบอร์โทรศัพท์ (10 หลัก)</span>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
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
                className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            ) : (
              <div className="flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/60 px-3 font-mono text-sm text-[var(--fy-fg-m)]">
                <span>{target.phone ? formatThaiPhone(target.phone) : "ยังไม่ระบุเบอร์"}</span>
                <Lock size={14} aria-hidden="true" />
              </div>
            )}
          </div>

          {/* Direct Stamp Points Override (Owner-only editable, Staff read-only locked) */}
          <div className="grid grid-cols-1 min-w-0 gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--fy-fg)]">ปรับแต้มสะสมโดยตรง (0–10)</span>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                  <Lock size={11} /> เฉพาะเจ้าของร้าน
                </span>
              )}
            </div>
            {isOwner ? (
              <div className="grid grid-cols-1 min-w-0 gap-2 sm:grid-cols-2">
                <PointStepper
                  name="kratomPoints"
                  label="น้ำกระท่อม 1L"
                  ariaLabel="จำนวนแต้มกระท่อม น้ำกระท่อม 1L"
                  value={kratomPoints}
                  onChange={setKratomPoints}
                />
                <PointStepper
                  name="cannabisPoints"
                  label="กัญชา"
                  ariaLabel="จำนวนแต้มกัญชา"
                  value={cannabisPoints}
                  onChange={setCannabisPoints}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[var(--fy-fg-m)]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1">
                  น้ำ 1L: <b className="font-mono text-[var(--fy-fg)]">{target.kratomPoints}/10</b>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1">
                  กัญชา: <b className="font-mono text-[var(--fy-fg)]">{target.cannabisPoints}/10</b>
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
              className="fy-ghost-btn !min-h-[44px] px-4 !text-sm font-bold"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="fy-pill-btn !min-h-[44px] px-5 !text-sm font-extrabold"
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

function PointStepper({
  name,
  label,
  ariaLabel,
  value,
  onChange,
}: {
  name?: string;
  label: string;
  ariaLabel?: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 min-w-0 gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5">
      <div className="flex items-center justify-between gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
        <span>{label}</span>
        <span className="font-mono text-[11px] text-[var(--fy-fg-m)]">{value}/10</span>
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
          className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-0 disabled:opacity-40"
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
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2 text-center font-mono text-base font-extrabold text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
        />
        <button
          type="button"
          aria-label={`เพิ่มแต้ม ${label}`}
          disabled={value >= STAMP_GOAL}
          onClick={() => {
            playSfx("tap");
            onChange(Math.min(STAMP_GOAL, value + 1));
          }}
          className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-0 disabled:opacity-40"
        >
          <Plus size={15} />
        </button>
      </div>
    </div>
  );
}

function RegisterMemberModal({
  token,
  staffName,
  onClose,
  onError,
  onCreated,
}: {
  token: string;
  staffName: string;
  onClose: (scrollToCard?: boolean) => void;
  onError: (e: unknown) => void;
  onCreated: (member: StaffMemberView) => void;
}) {
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [vipTag, setVipTag] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [createdInfo, setCreatedInfo] = useState<{
    member: StaffMemberView;
    shownPin: string | null;
    autoGenerated: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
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
        onClose(Boolean(createdInfo));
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
  }, [onClose, saving, createdInfo]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    unlockSfx();
    setLocalError(null);

    const cleanNick = nickname.trim().replace(/\s+/g, " ");
    if (cleanNick.length < 1 || cleanNick.length > 30) {
      playSfx("error");
      setLocalError("กรอกชื่อเล่น 1–30 ตัวอักษร");
      return;
    }
    if (/^\d+$/.test(cleanNick)) {
      playSfx("error");
      setLocalError("ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน");
      return;
    }

    const cleanPhone = cleanThaiPhoneInput(phone);
    if (!cleanPhone) {
      playSfx("error");
      setLocalError("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
      return;
    }

    const rawPin = pin.trim();
    if (rawPin && !/^\d{6}$/.test(rawPin)) {
      playSfx("error");
      setLocalError("รหัส PIN ต้องเป็นตัวเลข 6 หลัก (หรือเว้นว่างให้ระบบสุ่มอัตโนมัติ)");
      return;
    }

    setSaving(true);
    try {
      const res = await staffCreateMember({
        data: {
          token,
          nickname: cleanNick,
          phone: cleanPhone,
          pin: rawPin || undefined,
          vipTag: vipTag.trim().slice(0, 32) || undefined,
          note: note.trim().slice(0, 200) || undefined,
          staffLabel: staffName || undefined,
        },
      });
      onCreated(res.member);
      setCreatedInfo({
        member: res.member,
        shownPin: res.generatedPin ?? (rawPin || null),
        autoGenerated: Boolean(res.generatedPin),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "สมัครสมาชิกไม่สำเร็จ";
      setLocalError(msg);
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPin = async () => {
    if (!createdInfo?.shownPin) return;
    unlockSfx();
    playSfx("tap");
    try {
      await navigator.clipboard.writeText(createdInfo.shownPin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked in restricted context */
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      id="staff-register-member-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-register-member-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] outline-none sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          playSfx("tap");
          onClose(Boolean(createdInfo));
        }
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-4 text-[var(--fy-fg)] shadow-2xl sm:rounded-2xl sm:p-5">
        <div className="flex items-start justify-between gap-2 border-b border-[var(--fy-border)] pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/v4/png/128/member-card.png"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              decoding="async"
              className="size-8 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <h3 id="staff-register-member-title" className="truncate font-display text-base font-extrabold">
                {createdInfo ? "สมัครสมาชิกสำเร็จ!" : "สมัครสมาชิกใหม่หน้าเคาน์เตอร์"}
              </h3>
              <p className="truncate text-xs text-[var(--fy-fg-m)]">
                {createdInfo
                  ? "เปิดบัตรสะสมแต้มคู่ 10 แถม 1 พร้อมตอกบัตรทันที"
                  : "ใช้เบอร์โทร + ชื่อเล่น ล็อกอินดูบัตรสะสมแต้มหน้าร้านได้ทันที"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            aria-label="ปิดหน้าต่างสมัครสมาชิกใหม่"
            onClick={() => {
              playSfx("tap");
              onClose(Boolean(createdInfo));
            }}
            className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-0"
          >
            <X size={16} />
          </button>
        </div>

        {createdInfo ? (
          <div className="mt-4 grid grid-cols-1 min-w-0 gap-4">
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center">
              <p className="font-display text-lg font-extrabold text-[var(--fy-fg)]">
                {createdInfo.member.memberCode}
              </p>
              {createdInfo.member.phone && (
                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {formatThaiPhone(createdInfo.member.phone)}
                </p>
              )}

              {createdInfo.shownPin && (
                <div className="mt-4 rounded-xl border border-amber-500/45 bg-[var(--fy-card)] p-3.5">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    {createdInfo.autoGenerated ? "รหัส PIN 6 หลัก (ระบบสุ่มให้อัตโนมัติ)" : "รหัส PIN 6 หลักของลูกค้า"}
                  </p>
                  <p
                    id="staff-generated-pin"
                    className="mt-1 font-mono text-3xl font-black tracking-[0.28em] text-[var(--fy-fg)]"
                  >
                    {createdInfo.shownPin}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--fy-fg-m)]">
                    แสดงรหัส PIN ครั้งนี้ครั้งเดียว — แจ้งลูกค้าหรือกดคัดลอกไว้ทันที
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyPin()}
                    className="fy-ghost-btn mt-3 !min-h-[44px] w-full gap-1.5 !text-sm font-bold"
                  >
                    {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                    <span>{copied ? "คัดลอกรหัส PIN แล้ว" : "คัดลอก PIN"}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                onClose(true);
              }}
              className="fy-pill-btn !min-h-[44px] w-full !text-sm font-extrabold"
            >
              <img
                src="/brand/v4/png/128/stamp-coin.png"
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                decoding="async"
                className="size-[18px] object-contain"
              />
              <span>เริ่มตอกบัตรเลย</span>
            </button>
          </div>
        ) : (
          <form className="mt-4 grid grid-cols-1 min-w-0 gap-3.5" onSubmit={(e) => void handleSubmit(e)}>
            {localError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                {localError}
              </div>
            )}

            <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              <span>ชื่อเล่นลูกค้า *</span>
              <input
                type="text"
                name="nickname"
                required
                value={nickname}
                maxLength={30}
                placeholder="เช่น พี่บอย / น้องแนน"
                onChange={(e) => setNickname(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            </label>

            <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              <span>เบอร์โทรศัพท์ 10 หลัก *</span>
              <input
                type="tel"
                name="phone"
                inputMode="tel"
                required
                value={phone}
                maxLength={20}
                placeholder="0812345678"
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            </label>

            <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              <span>รหัส PIN 6 หลัก (เว้นว่างให้ระบบสุ่มอัตโนมัติ)</span>
              <input
                type="text"
                name="pin"
                inputMode="numeric"
                value={pin}
                maxLength={6}
                placeholder="เว้นว่าง = สุ่ม PIN 6 หลักอัตโนมัติ"
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            </label>

            <div className="grid grid-cols-1 min-w-0 gap-1.5">
              <span className="text-xs font-bold text-[var(--fy-fg-m)]">ป้าย VIP (ไม่บังคับ)</span>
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
                          ? "border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200"
                          : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)]"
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
                placeholder="หรือพิมพ์ป้ายเอง"
                onChange={(e) => setVipTag(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            </div>

            <label className="grid grid-cols-1 min-w-0 gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              <span>หมายเหตุสมาชิก (ไม่บังคับ)</span>
              <textarea
                name="note"
                rows={2}
                value={note}
                maxLength={200}
                placeholder="เช่น ลูกค้าหน้าร้าน / ชอบสูตรหวานน้อย"
                onChange={(e) => setNote(e.target.value)}
                className="min-h-[72px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  playSfx("tap");
                  onClose(false);
                }}
                className="fy-ghost-btn !min-h-[44px] px-4 !text-sm font-bold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="fy-pill-btn !min-h-[44px] px-5 !text-sm font-extrabold"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                <span>สมัครสมาชิก</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function QrCameraScanner({
  onCode,
  onClose,
  onError,
}: {
  onCode: (text: string) => void;
  onClose: () => void;
  onError: (msg: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const doneRef = useRef(false);
  const onCodeRef = useRef(onCode);
  const onErrorRef = useRef(onError);
  onCodeRef.current = onCode;
  onErrorRef.current = onError;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const stopAll = () => {
      stopped = true;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (stream) {
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            /* ignore */
          }
        });
        stream = null;
      }
      const videoEl = videoRef.current;
      if (videoEl && videoEl.srcObject) {
        videoEl.srcObject = null;
      }
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onErrorRef.current("อุปกรณ์นี้เปิดกล้องไม่ได้ — ค้นหาด้วยชื่อเล่นหรือเบอร์แทน");
        return;
      }
      let acquired: MediaStream;
      try {
        acquired = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
      } catch {
        if (!stopped) {
          onErrorRef.current("ไม่ได้รับอนุญาตใช้กล้อง — ค้นหาด้วยชื่อเล่นหรือเบอร์แทน");
        }
        return;
      }
      if (stopped) {
        acquired.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            /* ignore */
          }
        });
        return;
      }
      stream = acquired;

      const video = videoRef.current;
      if (!video) {
        stopAll();
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      if (stopped) {
        stopAll();
        return;
      }

      let jsQR: (typeof import("jsqr"))["default"];
      try {
        ({ default: jsQR } = await import("jsqr"));
      } catch {
        const wasStopped = stopped;
        stopAll();
        if (!wasStopped) {
          onErrorRef.current("โหลดตัวสแกน QR ไม่สำเร็จ — ลองใหม่หรือค้นหาด้วยชื่อ/เบอร์แทน");
        }
        return;
      }
      if (stopped) {
        stopAll();
        return;
      }

      const tick = () => {
        if (stopped || doneRef.current) return;
        if (ctx && video.readyState >= 2 && video.videoWidth > 0) {
          const w = Math.min(640, video.videoWidth);
          const h = Math.round((video.videoHeight / video.videoWidth) * w);
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          const text = hit?.data?.trim();
          if (text && QR_PATTERN.test(text)) {
            doneRef.current = true;
            stopAll();
            onCodeRef.current(text);
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      stopAll();
    };
  }, []);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-2" id="staff-scanner">
      <div className="scan-view">
        <video ref={videoRef} muted playsInline />
      </div>
      <button
        type="button"
        className="fy-ghost-btn min-h-[44px] w-full"
        onClick={onClose}
        id="staff-scan-close"
      >
        <CameraOff size={18} /> ปิดกล้อง
      </button>
    </div>
  );
}

import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  ArchiveRestore,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from "@/components/staff/StaffLucide3DBridge";
import { MENU, type MenuCat } from "@/lib/catalog";
import { BRAND_ASSETS, getPosMiniIcon } from "@/lib/brand-assets";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import {
  staffDeleteMenuItem,
  staffResetMenuItem,
  staffRestoreMenuItem,
  staffSaveMenuItem,
  staffSaveStorefrontVisibility,
} from "@/lib/ops-api";
import {
  STOREFRONT_SECTION_TOGGLES,
  isItemVisibleOnStorefront,
  isPublicProductAllowed,
  type StorefrontVisibilityConfig,
} from "@/lib/storefront-visibility";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import {
  BrandPngButton,
  BrandStatusBadge,
} from "@/components/ui/brand-locked-assets";
import { BadgeIcon, GreenYellowChips, type BadgeIconName } from "@/components/ui/badge-icon";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
import { MenuSubcatChips } from "@/components/menu-subcat-chips";
import {
  effectiveSubcatId,
  groupItemsBySubcat,
  moveSubcatId,
  subcatChipsForCat,
  subcatsForCat,
  SUBCAT_DEFAULT_ICON,
  SUBCAT_ICON_CHOICES,
  SUBCAT_NAME_MAX,
  type MenuSubcat,
  type MenuSubcatSnapshot,
} from "@/lib/menu-subcats";
import {
  staffAssignMenuSubcat,
  staffCreateMenuSubcat,
  staffDeleteMenuSubcat,
  staffReorderMenuSubcats,
  staffUpdateMenuSubcat,
} from "@/lib/menu-subcats-api";
import { useMenuSubcatStore, useMenuSubcats } from "@/lib/menu-subcats-store";
import { invalidateStaffGroups } from "@/lib/staff-query";

type Toast = { msg: string; error?: boolean } | null;

const VISUAL_MINI_ICON_OPTIONS: { label: string; value: string; cat: MenuCat }[] = [
  { label: "ขวดฝาแดง 1L", value: BRAND_ASSETS.real_icons.formula_red_1l, cat: "bottle" },
  { label: "ขวดฝาเงิน 1L", value: BRAND_ASSETS.real_icons.formula_silver_1l, cat: "bottle" },
  { label: "ขวดตราไก่ 1L", value: BRAND_ASSETS.real_icons.formula_strong_1l, cat: "bottle" },
  { label: "แคปซูลเขียว-เหลือง", value: BRAND_ASSETS.pos_mini.pro_cap_gy, cat: "promo_gy" },
  { label: "ยาน้ำฟาเทค", value: BRAND_ASSETS.pos_mini.pro_fatech, cat: "promo_gy" },
  { label: "เซตโปร 150", value: BRAND_ASSETS.pos_mini.pro_set_150, cat: "promo_gy" },
  { label: "เซตโปร 200", value: BRAND_ASSETS.pos_mini.pro_set_200, cat: "promo_gy" },
  { label: "ดอกคิง 1G", value: BRAND_ASSETS.pos_mini.flower_king_1g, cat: "flower" },
  { label: "ซุปเปอร์บูฟ 3G", value: BRAND_ASSETS.real_icons.jar_3g, cat: "flower" },
  { label: "ซุปเปอร์บูฟ 1G", value: BRAND_ASSETS.pos_mini.flower_superboof_1g, cat: "flower" },
  { label: "ดอกโมชิ 1G", value: BRAND_ASSETS.pos_mini.flower_mochi_1g, cat: "flower" },
  { label: "ดอกไมอามี่ 1G", value: BRAND_ASSETS.pos_mini.flower_miami_1g, cat: "flower" },
  { label: "ถาดทริม 1G", value: BRAND_ASSETS.pos_mini.flower_trim_1g, cat: "flower" },
  { label: "VESS แดง", value: BRAND_ASSETS.pos_mini.smoke_vess_red, cat: "smoke" },
  { label: "VESS เขียว", value: BRAND_ASSETS.pos_mini.smoke_vess_green, cat: "smoke" },
  { label: "กรองทิพย์", value: BRAND_ASSETS.real_icons.mini.cigarette_pack, cat: "smoke" },
  { label: "TEXAS ฟ้า", value: BRAND_ASSETS.pos_mini.smoke_texas_blue, cat: "smoke" },
  { label: "น้ำตาลสด / มิกเซอร์", value: BRAND_ASSETS.real_icons.ice_palm, cat: "addon" },
  { label: "ชุดคอมโบ", value: BRAND_ASSETS.real_icons.combo_150, cat: "addon" },
  { label: "ดอกคราฟต์ (ไร้กรอบ)", value: BRAND_ASSETS.real_icons.craft_bud, cat: "flower" },
  { label: "หม้อต้ม JG01", value: BRAND_ASSETS.real_icons.brew_pot, cat: "addon" },
  { label: "มินิ ขวดแดง", value: BRAND_ASSETS.real_icons.mini.bottle_red, cat: "bottle" },
  { label: "มินิ ขวดอำพัน", value: BRAND_ASSETS.real_icons.mini.bottle_amber, cat: "bottle" },
  { label: "มินิ ดอกคราฟต์", value: BRAND_ASSETS.real_icons.mini.craft_bud, cat: "flower" },
  { label: "มินิ กระปุก 3G", value: BRAND_ASSETS.real_icons.mini.jar_3g, cat: "flower" },
  { label: "มินิ น้ำแข็ง", value: BRAND_ASSETS.real_icons.mini.ice_cube, cat: "addon" },
];

const MENU_IMAGE_OPTIONS = Array.from(
  new Map(
    [
      ...VISUAL_MINI_ICON_OPTIONS.map((o) => [o.value, { label: o.label, value: o.value }] as const),
      ...MENU.map((m) => [m.image, { label: `${m.name} (ภาพหน้าร้าน)`, value: m.image }] as const),
    ],
  ).values(),
);

const MENU_CAT_ZONES: {
  id: MenuCat;
  title: string;
  accent: string;
  icon: BadgeIconName;
  gy?: boolean;
}[] = [
  { id: "bottle", title: "หมวดน้ำสมุนไพร 1 ลิตร", accent: "#00E676", icon: "krt-red" },
  { id: "promo_gy", title: "หมวดโปรเขียว-เหลือง (แคปซูล · ฟาเทค · เซต 150/200)", accent: "#A6FF00", icon: "pro-cat-gy", gy: true },
  { id: "flower", title: "หมวดดอกกัญชาคัดเกรด", accent: "#B266FF", icon: "cnb-top-bud" },
  { id: "smoke", title: "หมวดบุหรี่ซอง (20+)", accent: "#FF9F1C", icon: "smk-krongthip" },
  { id: "addon", title: "หมวดมิกเซอร์ & อุปกรณ์เสริม", accent: "#00D4FF", icon: "raw-syrup" },
];

const SUBCAT_INPUT_CLS =
  "min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[#00D4FF] focus:outline-none sm:text-sm";
const ICON_BTN_CLS =
  "jg-action-spring inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)] disabled:opacity-40";

export function StaffMenuPanel({
  token,
  canEdit = true,
  canManageSubcats = canEdit,
  onRequestOwnerUnlock,
  onError,
  setToast,
}: {
  token: string;
  canEdit?: boolean;
  /** Subcategories are owner-only on the server. */
  canManageSubcats?: boolean;
  onRequestOwnerUnlock?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const shop = useShop();
  const subcatSnap = useMenuSubcats();
  const setSubcatSnapshot = useMenuSubcatStore((s) => s.setSnapshot);

  const [editing, setEditing] = useState<LiveMenuItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [showDeletedTray, setShowDeletedTray] = useState(false);
  const actionLockRef = useRef(false);

  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [price, setPrice] = useState("50");
  const [cost, setCost] = useState("");
  const [stockQtyInput, setStockQtyInput] = useState("");
  const [cat, setCat] = useState<MenuCat>("bottle");
  const [subcatId, setSubcatId] = useState("");
  const [image, setImage] = useState(VISUAL_MINI_ICON_OPTIONS[0].value);
  const [note, setNote] = useState("");
  const [inStock, setInStock] = useState(true);

  const formSubcats = subcatsForCat(subcatSnap.subcats, cat);

  const filteredActiveMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return shop.menu;
    return shop.menu.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.tag.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q),
    );
  }, [shop.menu, query]);

  const defaultImageForCat = (targetCat: MenuCat) =>
    VISUAL_MINI_ICON_OPTIONS.find((o) => o.cat === targetCat)?.value ??
    VISUAL_MINI_ICON_OPTIONS[0].value;

  const openEdit = (item: LiveMenuItem) => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("tap");
    setCreating(false);
    setEditing(item);
    setId(item.id);
    setName(item.name);
    setTag(item.tag);
    setPrice(String(item.price));
    setCost("");
    setStockQtyInput(item.stockQty !== undefined ? String(item.stockQty) : "");
    setCat(item.cat);
    setSubcatId(effectiveSubcatId(item, subcatSnap.subcats, subcatSnap.assignments) ?? "");
    setImage(item.image || getPosMiniIcon(item.id, item.cat));
    setNote(item.note);
    setInStock(item.inStock);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() =>
        document.getElementById("staff-menu-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    }
  };

  const openNew = (presetCat: MenuCat = "bottle", presetSubcat = "") => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("tap");
    setEditing(null);
    setCreating(true);
    setId(`item-${Date.now().toString(36).slice(-5)}`);
    setName("");
    setTag("เมนูใหม่");
    setPrice("50");
    setCost("25");
    setStockQtyInput("20");
    setCat(presetCat);
    setSubcatId(presetSubcat);
    setImage(defaultImageForCat(presetCat));
    setNote("");
    setInStock(true);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() =>
        document.getElementById("staff-menu-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    }
  };

  /** 0ms Optimistic Save (Create or Edit) */
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    unlockSfx();
    const trimmedName = name.trim();
    const numericPrice = Math.floor(Number(price));
    if (!trimmedName) {
      playSfx("error");
      setToast({ msg: "กรุณากรอกชื่อสินค้า", error: true });
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 9999) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุราคาสินค้า 1–9,999 บาท", error: true });
      return;
    }

    const parsedCost =
      cost.trim() !== "" && Number.isFinite(Number(cost)) ? Math.max(0, Math.floor(Number(cost))) : null;
    const parsedQty =
      stockQtyInput.trim() !== "" && Number.isFinite(Number(stockQtyInput))
        ? Math.max(0, Math.floor(Number(stockQtyInput)))
        : null;
    const cleanTag = tag.trim() || "เมนูใหม่";
    const cleanImage = image || defaultImageForCat(cat);
    const cleanNote = note.trim();
    const wantedSubcat = subcatId && formSubcats.some((s) => s.id === subcatId) ? subcatId : null;
    const storedSubcat = subcatSnap.assignments[id] ?? null;

    // 1) Instant 0ms UI update!
    shop.optimisticUpsertMenu(
      {
        id,
        name: trimmedName,
        tag: cleanTag,
        price: numericPrice,
        cat,
        image: cleanImage,
        note: cleanNote,
        inStock,
        isDeleted: false,
      },
      parsedQty,
    );
    playSfx("save");
    announceVoice("menu_saved");
    setEditing(null);
    setCreating(false);
    setToast({ msg: `บันทึก "${trimmedName}" ทันทีแล้ว` });

    // 2) Background persistence & SWR cache sync
    try {
      await staffSaveMenuItem({
        data: {
          token,
          id,
          name: trimmedName,
          tag: cleanTag,
          price: numericPrice,
          cat,
          image: cleanImage,
          note: cleanNote,
          inStock,
          cost: parsedCost,
          qty: parsedQty,
        },
      });
      if (canManageSubcats && wantedSubcat !== storedSubcat) {
        const snap = await staffAssignMenuSubcat({ data: { token, itemId: id, subcatId: wantedSubcat } });
        setSubcatSnapshot(snap);
      }
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  /** 0ms Optimistic Delete / Discontinue ANY item (default 18 SKUs or custom items) */
  const deleteMenuItem = async (item: LiveMenuItem, permanent = false) => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("remove");
    announceVoice("menu_deleted");

    // 1) Instant 0ms removal from Storefront, POS, and Active Menu
    shop.optimisticDeleteMenu(item.id, permanent);
    if (editing?.id === item.id) {
      setEditing(null);
      setCreating(false);
    }
    if (!permanent) {
      setShowDeletedTray(true);
    }
    setToast({
      msg: permanent
        ? `ลบ "${item.name}" ถาวรแล้ว`
        : `ลบ "${item.name}" ออกจากเมนูขายแล้ว (กู้คืนได้ด้านล่าง)`,
    });

    // 2) Persist on server
    try {
      await staffDeleteMenuItem({
        data: {
          token,
          id: item.id,
          permanent,
        },
      });
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  /** 0ms Optimistic Restore discontinued item back onto active menu */
  const restoreMenuItem = async (item: LiveMenuItem) => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("save");
    announceVoice("menu_restored");
    shop.optimisticRestoreMenu(item.id);
    setToast({ msg: `กู้คืน "${item.name}" กลับขึ้นเมนูพร้อมขายแล้ว` });

    try {
      await staffRestoreMenuItem({ data: { token, id: item.id } });
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  /** 0ms Optimistic Reset default item back to factory defaults */
  const resetItem = async (itemId: string, itemName: string) => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("tap");
    announceVoice("menu_saved");
    shop.optimisticResetMenu(itemId);
    setEditing(null);
    setToast({ msg: `คืนค่าเริ่มต้น "${itemName}" แล้ว` });

    try {
      await staffResetMenuItem({ data: { token, id: itemId } });
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  /** 0ms Optimistic Stock Toggle */
  const toggleItemStock = async (item: LiveMenuItem) => {
    if (!canEdit) return;
    unlockSfx();
    const nextInStock = !item.inStock;
    playSfx("save");
    announceVoice("menu_saved");

    shop.optimisticUpsertMenu({
      id: item.id,
      name: item.name,
      tag: item.tag,
      price: item.price,
      cat: item.cat,
      image: item.image,
      note: item.note,
      inStock: nextInStock,
      isDeleted: false,
    });
    setToast({ msg: `${item.name}: ${nextInStock ? "เปิดพร้อมขายแล้ว" : "ตั้งเป็นของหมดชั่วคราว"}` });

    try {
      await staffSaveMenuItem({
        data: {
          token,
          id: item.id,
          name: item.name,
          tag: item.tag,
          price: item.price,
          cat: item.cat,
          image: item.image,
          note: item.note,
          inStock: nextInStock,
        },
      });
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  /** Shared runner for subcategory mutations */
  const runSubcat = async (
    fn: () => Promise<MenuSubcatSnapshot>,
    okMsg: string,
    sfx: "save" | "remove" = "save",
  ): Promise<boolean> => {
    if (!canManageSubcats || actionLockRef.current) return false;
    actionLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const snap = await fn();
      setSubcatSnapshot(snap);
      shop.refreshMenu();
      void invalidateStaffGroups(["menu", "orders", "stock"]);
      playSfx(sfx);
      setToast({ msg: okMsg });
      return true;
    } catch (err) {
      onError(err);
      return false;
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const subcatActions: SubcatActions = {
    create: (zoneCat, subName, icon) =>
      runSubcat(
        () => staffCreateMenuSubcat({ data: { token, cat: zoneCat, name: subName, icon } }),
        `สร้างหมวดย่อย "${subName}" แล้ว`,
      ),
    rename: (sc, subName, icon) =>
      runSubcat(
        () => staffUpdateMenuSubcat({ data: { token, id: sc.id, name: subName, icon } }),
        `บันทึกหมวดย่อย "${subName}" แล้ว`,
      ),
    remove: (sc) =>
      runSubcat(
        () => staffDeleteMenuSubcat({ data: { token, id: sc.id } }),
        `ลบหมวดย่อย "${sc.name}" แล้ว · สินค้าย้ายไป "ไม่มีหมวดย่อย"`,
        "remove",
      ),
    move: (zoneCat, sc, dir) => {
      const ids = subcatsForCat(subcatSnap.subcats, zoneCat).map((s) => s.id);
      const next = moveSubcatId(ids, sc.id, dir);
      if (next.join() === ids.join()) return Promise.resolve(false);
      return runSubcat(
        () => staffReorderMenuSubcats({ data: { token, cat: zoneCat, ids: next } }),
        `จัดลำดับ "${sc.name}" แล้ว`,
      );
    },
    assign: (item, nextSubcat) => {
      const label = nextSubcat
        ? subcatSnap.subcats.find((s) => s.id === nextSubcat)?.name ?? "หมวดย่อย"
        : "ไม่มีหมวดย่อย";
      return runSubcat(
        () => staffAssignMenuSubcat({ data: { token, itemId: item.id, subcatId: nextSubcat } }),
        `ย้าย "${item.name}" ไป ${label} แล้ว`,
      );
    },
  };

  const isBaseItem = editing ? MENU.some((m) => m.id === editing.id) : false;
  const [webPanelOpen, setWebPanelOpen] = useState(true);
  const [collapsedZones, setCollapsedZones] = useState<Record<string, boolean>>({});

  const allZonesCollapsed = MENU_CAT_ZONES.every((z) => collapsedZones[z.id]);
  const toggleAllZones = () => {
    unlockSfx();
    playSfx("tap");
    if (allZonesCollapsed) {
      setCollapsedZones({});
    } else {
      const next: Record<string, boolean> = {};
      for (const z of MENU_CAT_ZONES) next[z.id] = true;
      setCollapsedZones(next);
    }
  };

  /** 0ms Optimistic Storefront Visibility Saver */
  const saveVisibility = async (next: StorefrontVisibilityConfig, toastMsg: string) => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("save");
    announceVoice("menu_saved");
    shop.optimisticSetVisibility(next);
    setToast({ msg: toastMsg });
    try {
      await staffSaveStorefrontVisibility({
        data: { token, visibility: next },
      });
      shop.refreshMenu();
    } catch (err) {
      shop.refreshMenu();
      onError(err);
    }
  };

  const toggleWebSection = (
    key: (typeof STOREFRONT_SECTION_TOGGLES)[number]["key"],
    label: string,
  ) => {
    const nextVal = !shop.visibility[key];
    void saveVisibility(
      { ...shop.visibility, [key]: nextVal },
      `${label}: ${nextVal ? "เปิดโชว์บนหน้าเว็บแล้ว" : "ซ่อนจากหน้าเว็บแล้ว"}`,
    );
  };

  const toggleWebCategory = (catId: MenuCat, catTitle: string) => {
    const hidden = shop.visibility.hiddenCategories.includes(catId);
    const nextHidden = hidden
      ? shop.visibility.hiddenCategories.filter((c) => c !== catId)
      : [...shop.visibility.hiddenCategories, catId];
    void saveVisibility(
      { ...shop.visibility, hiddenCategories: nextHidden },
      `${catTitle}: ${hidden ? "เปิดโชว์บนหน้าเว็บแล้ว" : "ซ่อนจากหน้าเว็บ (ยังขายใน POS ได้)"}`,
    );
  };

  const toggleWebItem = (item: LiveMenuItem) => {
    const hidden = shop.visibility.hiddenItemIds.includes(item.id);
    const nextHidden = hidden
      ? shop.visibility.hiddenItemIds.filter((x) => x !== item.id)
      : [...shop.visibility.hiddenItemIds, item.id];
    void saveVisibility(
      { ...shop.visibility, hiddenItemIds: nextHidden },
      `${item.name}: ${hidden ? "เปิดโชว์หน้าเว็บแล้ว" : "ซ่อนจากหน้าเว็บ (ยังขายใน POS ได้)"}`,
    );
  };

  const activeWebSectionsCount = STOREFRONT_SECTION_TOGGLES.filter(
    (s) => shop.visibility[s.key],
  ).length;
  const visibleWebItemsCount = shop.menu.filter((m) => isItemVisibleOnStorefront(m, shop.visibility)).length;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3" id="staff-menu-panel">
      {/* ── Storefront Visibility Control Panel ("เลือกได้ว่าจะโชว์อะไรหน้าเว็บบ้าง") ── */}
      <section
        className="fy-card relative overflow-hidden border-[#00D4FF]/35"
        id="staff-storefront-visibility-panel"
        data-smart-section="โชว์หน้าเว็บ"
        aria-label="ตั้งค่าการแสดงผลบนหน้าเว็บลูกค้า"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#00D4FF] via-[#00E676] to-[#FFC400]"
        />
        <button
          type="button"
          id="staff-web-visibility-toggle"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            setWebPanelOpen((v) => !v);
          }}
          className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-[var(--fy-muted)]/40 sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="jg-mini-icon-pod grid size-9 shrink-0 place-items-center rounded-xl border border-[#00D4FF]/45 bg-[#00D4FF]/14 text-[#00D4FF]">
              <Globe size={17} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                  ควบคุมการแสดงผลหน้าเว็บ (เลือกสิ่งที่จะโชว์หน้าบ้าน)
                </p>
                <span className="rounded-full border border-[#00E676]/45 bg-[#00E676]/14 px-2 py-0.5 font-sans tabular-nums text-[10px] font-black text-[#00E676]">
                  โชว์ {visibleWebItemsCount}/{shop.menu.length} เมนู · {activeWebSectionsCount}/{STOREFRONT_SECTION_TOGGLES.length} โซน
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
                เลือกเปิด-ปิดโซน หมวด หรือรายสินค้าได้ทันที
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--fy-fg)]">
            <span>{webPanelOpen ? "ย่อเก็บ" : "กางตั้งค่า"}</span>
            {webPanelOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </button>

        {webPanelOpen && (
          <div className="grid gap-3 border-t border-[var(--fy-border)] p-3.5 sm:px-4">
            {/* 1) Storefront Sections Grid */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[var(--fy-fg-m)]">
                1. โซนและโปรโมชันที่โชว์บนหน้าเว็บลูกค้า (/)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {STOREFRONT_SECTION_TOGGLES.map((sec) => {
                  const on = shop.visibility[sec.key];
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      role="switch"
                      aria-checked={on}
                      disabled={!canEdit}
                      id={`web-toggle-${sec.key}`}
                      onClick={() => toggleWebSection(sec.key, sec.label)}
                      className={`jg-action-spring flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        on
                          ? "border-[#00E676]/45 bg-[#00E676]/10"
                          : "border-[var(--fy-border)] bg-[var(--fy-surface-2)]/70 opacity-75"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-[var(--fy-fg)]">
                          {on ? (
                            <Eye size={13} className="shrink-0 text-[#00E676]" />
                          ) : (
                            <EyeOff size={13} className="shrink-0 text-slate-400" />
                          )}
                          <span className="truncate">{sec.label}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-[var(--fy-fg-m)]">{sec.sub}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                          on
                            ? "bg-[#00E676] text-[#05120A]"
                            : "border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                        }`}
                      >
                        {on ? "โชว์" : "ซ่อน"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2) Category Visibility on Storefront */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[var(--fy-fg-m)]">
                2. หมวดสินค้าที่โชว์หน้าเว็บ (ซ่อนจากหน้าเว็บได้ โดยใน POS หลังบ้านยังขายได้ปกติ)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MENU_CAT_ZONES.map((z) => {
                  const shown = !shop.visibility.hiddenCategories.includes(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      disabled={!canEdit}
                      id={`web-cat-toggle-${z.id}`}
                      onClick={() => toggleWebCategory(z.id, z.title)}
                      className={`jg-action-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition ${
                        shown
                          ? "border-[#A6FF00]/50 bg-[#00E676]/14 text-[var(--fy-fg)]"
                          : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg-m)] line-through opacity-75"
                      }`}
                    >
                      {shown ? (
                        <Eye size={12} className="text-[#00E676]" />
                      ) : (
                        <EyeOff size={12} className="text-rose-400" />
                      )}
                      <span>{z.title.replace(/^หมวด/, "")}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Top Control & Summary Card */}
      <div className="fy-card relative overflow-hidden p-3.5 sm:p-4" data-smart-section="ค้นหา & เพิ่มเมนู">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#00E676] via-[#00D4FF] to-[#B266FF]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="mb-0.5 flex flex-wrap items-center gap-2">
              <p className="text-xs font-extrabold tabular-nums text-[var(--fy-fg)] sm:text-sm">
                เมนูขายจริง ({shop.menu.length} รายการ)
              </p>
              <CyberLiveRadarGif label="อัปเดต 0ms" accent="#00E676" />
            </div>
            <p className="text-[11px] tabular-nums text-[var(--fy-fg-m)]">
              พร้อมขาย <b className="text-[#00E676]">{shop.menu.filter((m) => m.inStock).length}</b> · พักหมด{" "}
              <b className="text-[#FFC400]">{shop.menu.filter((m) => !m.inStock).length}</b> · โชว์เว็บ{" "}
              <b className="text-[#00D4FF]">{visibleWebItemsCount}</b>
              {shop.deletedMenu.length > 0 && (
                <>
                  {" "}
                  · ถังพัก{" "}
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      setShowDeletedTray((v) => !v);
                    }}
                    className="font-extrabold text-[#FF3B5C] underline underline-offset-2"
                  >
                    {shop.deletedMenu.length} รายการ
                  </button>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="staff-menu-collapse-all"
              onClick={toggleAllZones}
              className="jg-action-spring inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-3 text-[11px] font-extrabold text-[var(--fy-fg)]"
            >
              {allZonesCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              <span>{allZonesCollapsed ? "กางทุกหมวด" : "ย่อทุกหมวด"}</span>
            </button>

            {shop.deletedMenu.length > 0 && (
              <button
                type="button"
                id="staff-menu-toggle-deleted"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setShowDeletedTray((v) => !v);
                }}
                className="jg-action-spring inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#FF3B5C]/45 bg-[#FF3B5C]/12 px-3 text-[11px] font-extrabold text-[#FF3B5C]"
              >
                <ArchiveRestore size={13} />
                <span>ถังพัก ({shop.deletedMenu.length})</span>
              </button>
            )}

            {canEdit ? (
              <button
                type="button"
                className="jg-staff-btn-primary-cyber jg-step-cta-beacon !min-h-[38px] !px-3.5 !text-xs"
                onClick={() => openNew()}
                id="staff-menu-add"
              >
                <Plus size={14} /> เพิ่มสินค้า
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--fy-fg-m)]"
                  id="staff-menu-readonly-badge"
                >
                  <Lock size={11} />
                  ดูอย่างเดียว
                </span>
                {onRequestOwnerUnlock && (
                  <BrandPngButton
                    id="menu-enable-write-btn"
                    asset="enable-write"
                    size="xs"
                    ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                    onClick={onRequestOwnerUnlock}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* Instant Filter Search */}
        <div className="mt-2.5">
          <label className="relative block">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--fy-fg-m)]"
            />
            <input
              type="search"
              id="staff-menu-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อเมนูเพื่อแก้ราคา สลับโชว์หน้าเว็บ หรือลบสินค้าที่เลิกขาย..."
              className="h-9 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pr-3 pl-8.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[#00D4FF] focus:outline-none sm:text-sm"
            />
          </label>
        </div>
      </div>

      {/* Instant Edit / Create Form with Visual Mini-Icon Grid Picker */}
      {canEdit && (editing || creating) && (
        <form
          onSubmit={save}
          className="fy-card jg-pop-in relative grid min-w-0 grid-cols-1 gap-3.5 overflow-hidden border-[#00D4FF]/55 p-4 sm:p-5"
          id="staff-menu-form"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#A6FF00] via-[#00D4FF] to-[#B266FF]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src={image}
                alt=""
                width={44}
                height={44}
                decoding="async"
                className="size-11 shrink-0 rounded-xl border border-[#00D4FF]/40 bg-[var(--fy-muted)] p-1 object-contain"
              />
              <div>
                <p className="text-sm font-extrabold text-[var(--fy-fg)] sm:text-base">
                  {creating ? "✨ เพิ่มเมนูสินค้าใหม่" : `✏️ แก้ไขเมนู: ${editing?.name}`}
                </p>
                <p className="font-sans tabular-nums text-[11px] text-[var(--fy-fg-m)]">รหัส SKU: {id}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)] sm:col-span-2">
              ชื่อสินค้า
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-muted)] px-3 text-sm font-semibold text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น สูตรแดงพิเศษ 1L หรือ ดอกคัดพิเศษ 1G"
                required
                id="menu-edit-name"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              ราคาขาย (฿)
              <input
                className="min-h-[44px] rounded-xl border border-[#00E676]/45 bg-[var(--fy-muted)] px-3 font-mono text-sm font-extrabold tabular-nums text-[#00E676] [appearance:textfield] focus:border-[#A6FF00] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                type="number"
                min={1}
                max={9999}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                id="menu-edit-price"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              ต้นทุน/หน่วย (฿ · ไม่บังคับ)
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-sans text-sm font-bold tabular-nums text-[#FFC400] [appearance:textfield] focus:border-[#FFC400] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                type="number"
                min={0}
                max={9999}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="คงเดิม"
                id="menu-edit-cost"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              ป้ายกำกับสั้น
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="เช่น ขายดี / G ละ 40"
                required
                id="menu-edit-tag"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              หมวดหมู่หลัก
              <select
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm font-semibold text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none"
                value={cat}
                onChange={(e) => {
                  const nextCat = e.target.value as MenuCat;
                  setCat(nextCat);
                  setSubcatId("");
                  if (creating) setImage(defaultImageForCat(nextCat));
                }}
                id="menu-edit-cat"
              >
                <option value="bottle">น้ำสมุนไพร 1 ลิตร</option>
                <option value="promo_gy">โปรเขียว-เหลือง (แคปซูล / ฟาเทค / เซต)</option>
                <option value="flower">ดอกกัญชา</option>
                <option value="smoke">บุหรี่ซอง</option>
                <option value="addon">มิกเซอร์ & อุปกรณ์เสริม</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              หมวดย่อย
              <select
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none disabled:opacity-60"
                value={subcatId}
                onChange={(e) => setSubcatId(e.target.value)}
                disabled={!canManageSubcats || formSubcats.length === 0}
                id="menu-edit-subcat"
              >
                <option value="">
                  {formSubcats.length === 0 ? "ยังไม่มีหมวดย่อยในหมวดนี้" : "ไม่มีหมวดย่อย"}
                </option>
                {formSubcats.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              สต็อกคงเหลือ (ไม่บังคับ)
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-sans text-sm font-bold tabular-nums text-[var(--fy-fg)] [appearance:textfield] focus:border-[#00D4FF] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                type="number"
                min={0}
                max={99999}
                value={stockQtyInput}
                onChange={(e) => setStockQtyInput(e.target.value)}
                placeholder="คงเดิม"
                id="menu-edit-qty"
              />
            </label>
          </div>

          {!isPublicProductAllowed({ id, cat, name, image }) && (
            <p
              className="rounded-xl border border-[#FFC400]/45 bg-[#FFC400]/10 px-3 py-2 text-xs font-bold text-[var(--fy-fg)]"
              role="status"
              id="menu-edit-web-blocked"
            >
              สินค้านี้จะไม่แสดงบนหน้าเว็บลูกค้า เพราะหมวด ชื่อ หรือรูปเข้าข่ายสินค้าควบคุม (ยังขายใน POS ได้)
            </p>
          )}

          {/* Visual Mini-Icon Picker + Fallback Select */}
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--fy-fg-m)]">
                เลือกมินิไอคอนสินค้า (แตะเลือกภาพตรงสินค้าจริง)
              </span>
              <select
                className="min-h-[36px] rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-xs text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                id="menu-edit-image"
                aria-label="เลือกรูปสินค้า"
              >
                {MENU_IMAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {VISUAL_MINI_ICON_OPTIONS.map((opt) => {
                const selected = image === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setImage(opt.value);
                    }}
                    className={`jg-action-spring flex shrink-0 flex-col items-center gap-1 rounded-xl border px-2.5 py-2 text-center ${
                      selected
                        ? "border-[#A6FF00] bg-[#00E676]/15 ring-1 ring-[#A6FF00]/50"
                        : "border-[var(--fy-border)] bg-[var(--fy-muted)] opacity-85 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={opt.value}
                      alt={opt.label}
                      width={38}
                      height={38}
                      loading="lazy"
                      decoding="async"
                      className="size-9 object-contain"
                    />
                    <span className="max-w-[78px] truncate text-[10px] font-bold text-[var(--fy-fg)]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
            คำอธิบายสั้น (แสดงหน้าร้าน)
            <input
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="รายละเอียดรสชาติ / โปรโมชั่นสั้นๆ"
              id="menu-edit-note"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-extrabold text-[var(--fy-fg)]">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => {
                unlockSfx();
                playSfx("tap");
                setInStock(e.target.checked);
              }}
              className="size-4 accent-[#00E676]"
              id="menu-edit-stock"
            />
            เปิดขายทันที (เอาติ๊กออกเพื่อขึ้น “หมดชั่วคราว”)
          </label>

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--fy-border)] pt-3">
            <button
              type="submit"
              className="jg-staff-btn-primary-cyber !min-h-[44px] !px-5 !text-xs"
              disabled={busy}
              id="menu-edit-save"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} บันทึกทันที
            </button>
            <button
              type="button"
              className="jg-action-spring inline-flex min-h-[44px] items-center rounded-full border border-[var(--fy-border-strong)] bg-[var(--fy-muted)] px-4 text-xs font-bold text-[var(--fy-fg)]"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setEditing(null);
                setCreating(false);
              }}
            >
              ยกเลิก
            </button>

            {editing && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {isBaseItem && (
                  <button
                    type="button"
                    className="jg-action-spring inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 text-xs font-bold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                    disabled={busy}
                    onClick={() => void resetItem(editing.id, editing.name)}
                    id="menu-edit-reset"
                  >
                    <RotateCcw size={13} /> คืนค่าเริ่มต้น
                  </button>
                )}
                <button
                  type="button"
                  className="jg-staff-btn-danger-cyber !min-h-[44px] !px-4 !text-xs"
                  disabled={busy}
                  onClick={() => void deleteMenuItem(editing, false)}
                  id="menu-edit-delete"
                >
                  <Trash2 size={13} /> ลบออกจากเมนูขาย
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {/* Category → Subcategory → Items */}
      {MENU_CAT_ZONES.map((zone) => {
        const items = filteredActiveMenu.filter((m) => m.cat === zone.id);
        if (items.length === 0 && (Boolean(query.trim()) || !canEdit)) return null;
        return (
          <MenuZoneSection
            key={zone.id}
            zone={zone}
            items={items}
            snapshot={subcatSnap}
            canEdit={canEdit}
            canManageSubcats={canManageSubcats}
            busy={busy}
            collapsed={Boolean(collapsedZones[zone.id]) && !query.trim()}
            onToggleCollapse={() => {
              unlockSfx();
              playSfx("tap");
              setCollapsedZones((prev) => ({ ...prev, [zone.id]: !prev[zone.id] }));
            }}
            isCatHiddenOnWeb={shop.visibility.hiddenCategories.includes(zone.id)}
            hiddenItemIds={shop.visibility.hiddenItemIds}
            onToggleItemWeb={(item) => toggleWebItem(item)}
            actions={subcatActions}
            onToggleStock={(item) => void toggleItemStock(item)}
            onEdit={openEdit}
            onDelete={(item) => void deleteMenuItem(item, false)}
            onAddItem={(sid) => openNew(zone.id, sid)}
          />
        );
      })}

      {/* Discontinued / Deleted Items Tray (1-Tap Restore or Permanent Purge) */}
      {shop.deletedMenu.length > 0 && (
        <section
          className="fy-card overflow-hidden border-[#FF3B5C]/40"
          id="staff-deleted-menu-tray"
          data-smart-section="ถังพักที่ลบ"
          aria-label="รายการเมนูที่ลบหรือเลิกขายแล้ว"
        >
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setShowDeletedTray((v) => !v);
            }}
            className="flex w-full items-center justify-between gap-2 bg-[#FF3B5C]/10 px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2.5">
              <Trash2 size={16} className="text-[#FF3B5C]" />
              <div>
                <p className="text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                  ถังพักเมนูที่ลบ / เลิกขายแล้ว ({shop.deletedMenu.length} รายการ)
                </p>
                <p className="text-[11px] text-[var(--fy-fg-m)]">
                  ซ่อนจากหน้าร้าน POS และสต็อกแล้ว · กดกู้คืนกลับขึ้นเมนูได้ในคลิกเดียว
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF3B5C]/40 px-2.5 py-1 text-[11px] font-bold text-[#FF3B5C]">
              {showDeletedTray ? "พับเก็บ" : "เปิดดู"}
              {showDeletedTray ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </span>
          </button>

          {showDeletedTray && (
            <div className="divide-y divide-[var(--fy-border)]">
              {shop.deletedMenu.map((item) => (
                <div
                  key={item.id}
                  id={`staff-deleted-row-${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={getPosMiniIcon(item.id, item.cat)}
                      alt=""
                      width={36}
                      height={36}
                      loading="lazy"
                      decoding="async"
                      className="size-9 shrink-0 rounded-xl bg-[var(--fy-muted)] p-1 object-contain opacity-65 grayscale"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--fy-fg)] line-through opacity-80 sm:text-sm">
                        {item.name}
                      </p>
                      <p className="font-sans tabular-nums text-[11px] text-[var(--fy-fg-m)]">
                        ฿{item.price} · {item.tag}
                      </p>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        id={`staff-menu-restore-${item.id}`}
                        onClick={() => void restoreMenuItem(item)}
                        className="jg-action-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#00E676]/55 bg-[#00E676]/15 px-3 text-xs font-extrabold text-[#00E676]"
                      >
                        <ArchiveRestore size={14} />
                        <span>กู้คืนขึ้นเมนู</span>
                      </button>
                      {item.isCustom && (
                        <button
                          type="button"
                          id={`staff-menu-purge-${item.id}`}
                          onClick={() => void deleteMenuItem(item, true)}
                          className="jg-action-spring inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#FF3B5C]/50 bg-[#FF3B5C]/15 px-2.5 text-xs font-extrabold text-[#FF3B5C]"
                        >
                          <Trash2 size={13} />
                          <span>ลบถาวร</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

type SubcatActions = {
  create: (cat: MenuCat, name: string, icon: BadgeIconName) => Promise<boolean>;
  rename: (sc: MenuSubcat, name: string, icon: BadgeIconName) => Promise<boolean>;
  remove: (sc: MenuSubcat) => Promise<boolean>;
  move: (cat: MenuCat, sc: MenuSubcat, dir: -1 | 1) => Promise<boolean>;
  assign: (item: LiveMenuItem, subcatId: string | null) => Promise<boolean>;
};

function SubcatIconPicker({
  cat,
  value,
  onChange,
  idPrefix,
}: {
  cat: MenuCat;
  value: BadgeIconName;
  onChange: (v: BadgeIconName) => void;
  idPrefix: string;
}) {
  return (
    <div className="flex min-w-0 flex-wrap gap-1.5" role="radiogroup" aria-label="ไอคอนหมวดย่อย">
      {SUBCAT_ICON_CHOICES[cat].map((icon) => {
        const on = value === icon;
        return (
          <button
            key={icon}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`ไอคอน ${icon}`}
            id={`${idPrefix}-${icon}`}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onChange(icon);
            }}
            className={`jg-action-spring inline-flex size-11 items-center justify-center rounded-xl border ${
              on ? "border-[#A6FF00] bg-[#A6FF00]/15" : "border-[var(--fy-border)] bg-[var(--fy-muted)]"
            }`}
          >
            <BadgeIcon name={icon} size="sm" />
          </button>
        );
      })}
    </div>
  );
}

function MenuZoneSection({
  zone,
  items,
  snapshot,
  canEdit,
  canManageSubcats,
  busy,
  collapsed = false,
  onToggleCollapse,
  isCatHiddenOnWeb = false,
  hiddenItemIds = [],
  onToggleItemWeb,
  actions,
  onToggleStock,
  onEdit,
  onDelete,
  onAddItem,
}: {
  zone: (typeof MENU_CAT_ZONES)[number];
  items: LiveMenuItem[];
  snapshot: MenuSubcatSnapshot;
  canEdit: boolean;
  canManageSubcats: boolean;
  busy: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  isCatHiddenOnWeb?: boolean;
  hiddenItemIds?: string[];
  onToggleItemWeb: (item: LiveMenuItem) => void;
  actions: SubcatActions;
  onToggleStock: (item: LiveMenuItem) => void;
  onEdit: (item: LiveMenuItem) => void;
  onDelete: (item: LiveMenuItem) => void;
  onAddItem: (subcatId: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<BadgeIconName>(SUBCAT_DEFAULT_ICON[zone.id]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [renameIcon, setRenameIcon] = useState<BadgeIconName>(SUBCAT_DEFAULT_ICON[zone.id]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [chip, setChip] = useState("all");

  const subcats = subcatsForCat(snapshot.subcats, zone.id);
  const hasSubcats = subcats.length > 0;
  const groups = groupItemsBySubcat(items, zone.id, snapshot, true);
  const chips = subcatChipsForCat(items, zone.id, snapshot);
  const noneCount = groups.find((g) => g.subcat === null)?.items.length ?? 0;
  const adminChips = hasSubcats
    ? [...chips, { id: "none", name: "ไม่มีหมวดย่อย", icon: "ui-box-in" as BadgeIconName, count: noneCount }]
    : [];
  const activeChip = chip === "all" || chip === "none" || subcats.some((s) => s.id === chip) ? chip : "all";
  const visibleGroups = groups.filter((g) => {
    if (activeChip === "all") return g.subcat !== null || g.items.length > 0 || !hasSubcats;
    if (activeChip === "none") return g.subcat === null;
    return g.subcat?.id === activeChip;
  });

  const submitNew = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      playSfx("error");
      return;
    }
    const ok = await actions.create(zone.id, trimmed, newIcon);
    if (ok) {
      setNewName("");
      setAdding(false);
    }
  };

  const submitRename = async (e: FormEvent, sc: MenuSubcat) => {
    e.preventDefault();
    const trimmed = renameText.trim();
    if (!trimmed) {
      playSfx("error");
      return;
    }
    const ok = await actions.rename(sc, trimmed, renameIcon);
    if (ok) setRenamingId(null);
  };

  let rowIndex = 0;

  return (
    <section
      className="fy-card relative min-w-0 overflow-hidden"
      style={{ borderColor: `${zone.accent}3b` } as CSSProperties}
      aria-label={zone.title}
      id={`staff-menu-zone-${zone.id}`}
      data-smart-section={zone.title.replace(/^หมวด/, "").split(" (")[0]}
      data-cat={zone.id}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
        style={{ backgroundColor: zone.accent }}
      />

      {/* Category header (with built-in ย่อ/กาง collapse button) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4 ${
          collapsed ? "" : "border-b border-[var(--fy-border)]"
        }`}
        style={{ background: `linear-gradient(90deg, ${zone.accent}14, transparent)` } as CSSProperties}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          id={`staff-zone-collapse-${zone.id}`}
        >
          <BadgeIcon name={zone.icon} size="sm" />
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-1.5 truncate text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
              <span>{zone.title}</span>
              {zone.gy && <GreenYellowChips size="xs" />}
              {isCatHiddenOnWeb && (
                <span className="rounded-full border border-rose-400/40 bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                  ซ่อนหน้าเว็บ
                </span>
              )}
            </h2>
            <p className="font-sans text-[10.5px] tabular-nums text-[var(--fy-fg-m)]">
              {items.length} รายการ · {subcats.length} หมวดย่อย
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {canEdit && !collapsed && (
            <>
              <button
                type="button"
                onClick={() => onAddItem("")}
                className="jg-action-spring inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold"
                style={
                  {
                    borderColor: `${zone.accent}55`,
                    backgroundColor: `${zone.accent}18`,
                    color: zone.accent,
                  } as CSSProperties
                }
                id={`staff-zone-add-item-${zone.id}`}
              >
                <Plus size={12} />
                <span>เพิ่ม</span>
              </button>
              {canManageSubcats && (
                <button
                  type="button"
                  id={`staff-subcat-add-${zone.id}`}
                  disabled={busy}
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setAdding((v) => !v);
                    setNewIcon(SUBCAT_DEFAULT_ICON[zone.id]);
                  }}
                  className="jg-action-spring inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-muted)] px-2 text-[11px] font-bold text-[var(--fy-fg)] disabled:opacity-50"
                >
                  <BadgeIcon name="ui-plus" size="xs" />
                  <span className="hidden sm:inline">หมวดย่อย</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className="jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-[11px] font-bold text-[var(--fy-fg)]"
          >
            <span>{collapsed ? "กาง" : "ย่อ"}</span>
            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Create subcat inline form */}
          {canManageSubcats && adding && (
            <form
              onSubmit={submitNew}
              className="grid min-w-0 gap-2.5 border-b border-[var(--fy-border)] bg-[var(--fy-card-muted)] p-3.5 sm:px-4"
              id={`staff-subcat-create-${zone.id}`}
        >
          <label className="grid gap-1 text-xs font-semibold text-[var(--fy-fg-m)]">
            ชื่อหมวดย่อยใหม่ใน {zone.title}
            <input
              className={SUBCAT_INPUT_CLS}
              value={newName}
              maxLength={SUBCAT_NAME_MAX}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="เช่น สูตรเข้มข้น, ดอกนอก, ซองแข็ง"
              id={`staff-subcat-new-name-${zone.id}`}
              autoFocus
              required
            />
          </label>
          <SubcatIconPicker
            cat={zone.id}
            value={newIcon}
            onChange={setNewIcon}
            idPrefix={`staff-subcat-new-icon-${zone.id}`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !newName.trim()}
              id={`staff-subcat-create-save-${zone.id}`}
              className="jg-action-spring inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] disabled:opacity-50"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
              บันทึกหมวดย่อย
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                setAdding(false);
              }}
              className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--fy-border)] px-4 text-xs font-bold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      {/* Subcat filter chips */}
      {hasSubcats && (
        <div className="border-b border-[var(--fy-border)] px-3.5 py-2 sm:px-4">
          <MenuSubcatChips
            chips={adminChips}
            selected={activeChip}
            onSelect={setChip}
            totalCount={items.length}
            idPrefix={`staff-subcat-chip-${zone.id}`}
            ariaLabel={`กรองหมวดย่อย ${zone.title}`}
          />
        </div>
      )}

      {!hasSubcats && items.length === 0 && (
        <p className="px-4 py-5 text-center text-xs text-[var(--fy-fg-m)]">ยังไม่มีสินค้าในหมวดนี้</p>
      )}

      {visibleGroups.map((group) => {
        const sc = group.subcat;
        const idx = sc ? subcats.findIndex((s) => s.id === sc.id) : -1;
        const groupKey = sc?.id ?? "none";
        return (
          <div key={groupKey} className="min-w-0" id={`staff-subcat-group-${zone.id}-${groupKey}`}>
            {hasSubcats && (
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--fy-border)] bg-[var(--fy-muted)]/60 px-3.5 py-2 sm:px-4">
                {sc && renamingId === sc.id ? (
                  <form
                    onSubmit={(e) => void submitRename(e, sc)}
                    className="grid w-full min-w-0 gap-2"
                    id={`staff-subcat-rename-form-${sc.id}`}
                  >
                    <input
                      className={SUBCAT_INPUT_CLS}
                      value={renameText}
                      maxLength={SUBCAT_NAME_MAX}
                      onChange={(e) => setRenameText(e.target.value)}
                      id={`staff-subcat-rename-input-${sc.id}`}
                      aria-label="ชื่อหมวดย่อย"
                      autoFocus
                      required
                    />
                    <SubcatIconPicker
                      cat={zone.id}
                      value={renameIcon}
                      onChange={setRenameIcon}
                      idPrefix={`staff-subcat-rename-icon-${sc.id}`}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy || !renameText.trim()}
                        id={`staff-subcat-rename-save-${sc.id}`}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] disabled:opacity-50"
                      >
                        <BadgeIcon name="ui-verify" size="xs" /> บันทึกชื่อ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx("tap");
                          setRenamingId(null);
                        }}
                        className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--fy-border)] px-4 text-xs font-bold text-[var(--fy-fg-m)]"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <BadgeIcon name={sc ? sc.icon : "ui-box-in"} size="sm" />
                      <p className={`truncate text-xs font-bold ${sc ? "text-[#FFC400]" : "text-[var(--fy-fg-m)]"}`}>
                        {sc ? sc.name : "ไม่มีหมวดย่อย"}
                      </p>
                      <span className="shrink-0 rounded-full bg-[var(--fy-card)] px-2 py-0.5 font-mono text-[10px] font-black tabular-nums text-[var(--fy-fg)]">
                        {group.items.length}
                      </span>
                    </div>
                    {canManageSubcats && sc && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          className={ICON_BTN_CLS}
                          disabled={busy || idx <= 0}
                          onClick={() => void actions.move(zone.id, sc, -1)}
                          aria-label={`เลื่อน ${sc.name} ขึ้น`}
                          id={`staff-subcat-up-${sc.id}`}
                        >
                          <ChevronUp size={16} />
                        </button>
                        <button
                          type="button"
                          className={ICON_BTN_CLS}
                          disabled={busy || idx >= subcats.length - 1}
                          onClick={() => void actions.move(zone.id, sc, 1)}
                          aria-label={`เลื่อน ${sc.name} ลง`}
                          id={`staff-subcat-down-${sc.id}`}
                        >
                          <ChevronDown size={16} />
                        </button>
                        <button
                          type="button"
                          className={ICON_BTN_CLS}
                          disabled={busy}
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setConfirmDeleteId(null);
                            setRenamingId(sc.id);
                            setRenameText(sc.name);
                            setRenameIcon(sc.icon);
                          }}
                          aria-label={`เปลี่ยนชื่อ ${sc.name}`}
                          id={`staff-subcat-rename-${sc.id}`}
                        >
                          <BadgeIcon name="ui-edit" size="sm" />
                        </button>
                        {confirmDeleteId === sc.id ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void actions.remove(sc);
                            }}
                            id={`staff-subcat-delete-confirm-${sc.id}`}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-500/60 bg-rose-500/15 px-2.5 text-[11px] font-extrabold text-rose-300"
                          >
                            <BadgeIcon name="ui-trash-red" size="xs" /> ยืนยันลบ
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={ICON_BTN_CLS}
                            disabled={busy}
                            onClick={() => {
                              unlockSfx();
                              playSfx("warning");
                              setConfirmDeleteId(sc.id);
                            }}
                            aria-label={`ลบหมวดย่อย ${sc.name}`}
                            id={`staff-subcat-delete-${sc.id}`}
                          >
                            <BadgeIcon name="ui-trash-red" size="sm" />
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {group.items.length === 0 ? (
              hasSubcats && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 text-[11px] text-[var(--fy-fg-m)] sm:px-4">
                  <span>
                    {sc
                      ? canManageSubcats
                        ? "ยังไม่มีสินค้าในหมวดย่อยนี้ · เลือกหมวดย่อยที่แถวสินค้าเพื่อย้ายเข้ามา"
                        : "ยังไม่มีสินค้าในหมวดย่อยนี้"
                      : "ทุกสินค้าอยู่ในหมวดย่อยแล้ว"}
                  </span>
                  {canManageSubcats && sc && (
                    <button
                      type="button"
                      onClick={() => onAddItem(sc.id)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--fy-border-strong)] px-3 font-bold text-[var(--fy-fg)]"
                      id={`staff-subcat-add-item-${sc.id}`}
                    >
                      <BadgeIcon name="ui-plus" size="xs" /> เพิ่มสินค้าใหม่ที่นี่
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="divide-y divide-[var(--fy-border)]">
                {group.items.map((item) => {
                  rowIndex += 1;
                  return (
                    <MenuItemRow
                      key={item.id}
                      item={item}
                      index={rowIndex}
                      accent={zone.accent}
                      canEdit={canEdit}
                      canManageSubcats={canManageSubcats}
                      hiddenOnWeb={isCatHiddenOnWeb || hiddenItemIds.includes(item.id)}
                      onToggleWeb={() => onToggleItemWeb(item)}
                      subcats={subcats}
                      currentSubcat={sc?.id ?? ""}
                      confirmingDelete={confirmDeleteItemId === item.id}
                      onRequestDelete={() => {
                        unlockSfx();
                        playSfx("warning");
                        setConfirmDeleteItemId((prev) => (prev === item.id ? null : item.id));
                      }}
                      onCancelDelete={() => setConfirmDeleteItemId(null)}
                      onConfirmDelete={() => {
                        setConfirmDeleteItemId(null);
                        onDelete(item);
                      }}
                      onToggleStock={onToggleStock}
                      onEdit={onEdit}
                      onAssign={(next) => void actions.assign(item, next)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
        </>
      )}
    </section>
  );
}

function MenuItemRow({
  item,
  index,
  accent,
  canEdit,
  canManageSubcats,
  hiddenOnWeb = false,
  onToggleWeb,
  subcats,
  currentSubcat,
  confirmingDelete,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onToggleStock,
  onEdit,
  onAssign,
}: {
  item: LiveMenuItem;
  index: number;
  accent: string;
  canEdit: boolean;
  canManageSubcats: boolean;
  hiddenOnWeb?: boolean;
  onToggleWeb?: () => void;
  subcats: MenuSubcat[];
  currentSubcat: string;
  confirmingDelete: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onToggleStock: (item: LiveMenuItem) => void;
  onEdit: (item: LiveMenuItem) => void;
  onAssign: (subcatId: string | null) => void;
}) {
  const displayThumb =
    item.image && item.image.startsWith("/assets/icons/pos_mini/")
      ? item.image
      : getPosMiniIcon(item.id, item.cat);

  return (
    <div
      id={`staff-menu-row-${item.id}`}
      className="min-w-0 px-3 py-2.5 transition hover:bg-[var(--fy-muted)]/45 sm:px-4"
    >
      <div className="grid min-w-0 grid-cols-[26px_42px_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[36px_48px_minmax(0,1fr)_84px_auto]">
        <span className="font-mono text-[11px] tabular-nums text-[var(--fy-fg-m)]">
          #{String(index).padStart(2, "0")}
        </span>

        <div className="flex items-center">
          <button
            type="button"
            role="switch"
            aria-checked={item.inStock}
            disabled={!canEdit}
            onClick={() => onToggleStock(item)}
            aria-label={`สลับสถานะ ${item.name}`}
            className={`inline-flex min-h-[36px] min-w-[38px] items-center justify-center rounded-xl transition ${
              !canEdit ? "cursor-not-allowed opacity-65" : ""
            }`}
          >
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                item.inStock ? "bg-[#00E676]" : "bg-slate-500/45"
              }`}
            >
              <span
                className={`inline-block size-3.5 transform rounded-full bg-white shadow transition ${
                  item.inStock ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <span
            className="jg-mini-icon-pod grid size-12 shrink-0 place-items-center rounded-2xl border p-1.5"
            style={{ borderColor: `${accent}58` } as CSSProperties}
          >
            <img
              src={displayThumb}
              alt=""
              aria-hidden="true"
              width={34}
              height={34}
              loading="lazy"
              decoding="async"
              className="jg-mini-icon-img size-10 object-contain"
            />
          </span>
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <p className="truncate text-xs font-extrabold text-[var(--fy-fg)] sm:text-[13px]">{item.name}</p>
              <BrandStatusBadge kind={item.inStock ? "ready" : "out-stock"} size="xs" />
              {hiddenOnWeb && (
                <span className="rounded-md border border-slate-400/35 bg-slate-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-300">
                  เฉพาะ POS
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
              <span className="font-sans font-extrabold tabular-nums text-[#FFC400] sm:hidden">
                ฿{item.price} ·{" "}
              </span>
              {item.tag}
              {item.stockQty !== undefined && (
                <span className="ml-1.5 font-sans tabular-nums text-[10.5px] opacity-80">
                  (เหลือ {item.stockQty})
                </span>
              )}
            </p>
          </div>
        </div>

        <span className="hidden text-right font-sans text-xs font-black tabular-nums text-[#FFC400] sm:block sm:text-sm">
          ฿{item.price}
        </span>

        <div className="flex items-center justify-end gap-1">
          {canEdit ? (
            confirmingDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onConfirmDelete}
                  id={`staff-menu-delete-confirm-${item.id}`}
                  className="jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#FF3B5C] bg-[#FF3B5C] px-2 text-[11px] font-black text-white"
                >
                  <Trash2 size={11} /> ยืนยันลบ
                </button>
                <button
                  type="button"
                  onClick={onCancelDelete}
                  className="inline-flex min-h-[34px] items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2 text-[11px] font-bold text-[var(--fy-fg-m)]"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <>
                {onToggleWeb && (
                  <button
                    type="button"
                    onClick={onToggleWeb}
                    id={`staff-menu-web-${item.id}`}
                    title={hiddenOnWeb ? "กดเพื่อเปิดโชว์หน้าเว็บ" : "กดเพื่อซ่อนจากหน้าเว็บ (ยังขายใน POS ได้)"}
                    aria-label={hiddenOnWeb ? `เปิดโชว์ ${item.name} บนหน้าเว็บ` : `ซ่อน ${item.name} จากหน้าเว็บ`}
                    className={`jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 text-[11px] font-extrabold ${
                      hiddenOnWeb
                        ? "border-slate-500/40 bg-slate-500/12 text-slate-400"
                        : "border-[#00E676]/45 bg-[#00E676]/12 text-[#00E676]"
                    }`}
                  >
                    {hiddenOnWeb ? <EyeOff size={12} /> : <Eye size={12} />}
                    <span className="hidden md:inline">{hiddenOnWeb ? "ซ่อนเว็บ" : "โชว์เว็บ"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  id={`staff-menu-edit-${item.id}`}
                  className="jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/12 px-2 text-[11px] font-extrabold text-[#00D4FF]"
                >
                  <Pencil size={12} />
                  <span className="hidden sm:inline">แก้</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestDelete}
                  id={`staff-menu-delete-${item.id}`}
                  aria-label={`ลบ ${item.name} ออกจากเมนู`}
                  title="ลบสินค้าที่เลิกขายออกจากเมนู"
                  className="jg-action-spring inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/12 px-1.5 text-xs font-extrabold text-[#FF3B5C]"
                >
                  <Trash2 size={12} />
                </button>
              </>
            )
          ) : (
            <span className="text-[11px] text-[var(--fy-fg-m)]">ดูอย่างเดียว</span>
          )}
        </div>
      </div>

      {canManageSubcats && subcats.length > 0 && (
        <label className="mt-2 flex min-w-0 items-center gap-2 pl-0 sm:pl-[106px]">
          <BadgeIcon name="ui-list" size="xs" />
          <span className="shrink-0 text-[11px] font-semibold text-[var(--fy-fg-m)]">หมวดย่อย</span>
          <select
            value={currentSubcat}
            onChange={(e) => onAssign(e.target.value || null)}
            id={`staff-menu-subcat-${item.id}`}
            aria-label={`หมวดย่อยของ ${item.name}`}
            className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-sm text-[var(--fy-fg)] focus:border-[#00D4FF] focus:outline-none sm:max-w-[260px] sm:text-xs"
          >
            <option value="">ไม่มีหมวดย่อย</option>
            {subcats.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

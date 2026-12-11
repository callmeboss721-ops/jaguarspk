import { useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, Loader2, Lock, Pencil, Plus, RotateCcw, Save } from "lucide-react";
import { MENU, type MenuCat } from "@/lib/catalog";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import { staffResetMenuItem, staffSaveMenuItem } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  BrandPngButton,
  BrandStatusBadge,
} from "@/components/ui/brand-locked-assets";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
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

type Toast = { msg: string; error?: boolean } | null;

const MENU_IMAGE_OPTIONS = Array.from(
  new Map(MENU.map((m) => [m.image, { label: m.name, value: m.image }])).values(),
);

const MENU_CAT_ZONES: {
  id: MenuCat;
  title: string;
  icon: BadgeIconName;
}[] = [
  { id: "bottle", title: "หมวดน้ำสมุนไพร 1 ลิตร", icon: "krt-red" },
  { id: "flower", title: "หมวดดอกกัญชาคัดเกรด", icon: "cnb-top-bud" },
  { id: "smoke", title: "หมวดบุหรี่ซอง (20+)", icon: "smk-krongthip" },
  { id: "addon", title: "หมวดมิกเซอร์ & อุปกรณ์เสริม", icon: "raw-syrup" },
];

const SUBCAT_INPUT_CLS =
  "min-h-[44px] w-full min-w-0 rounded-xl border border-[rgba(0,166,81,0.35)] bg-[#050816] px-3 text-base text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00] focus:outline-none sm:text-sm";
const ICON_BTN_CLS =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-[rgba(0,166,81,0.35)] bg-[#050816] text-[#94A3B8] transition hover:text-white active:scale-95 disabled:opacity-40";

export function StaffMenuPanel({
  token,
  canEdit = true,
  onRequestOwnerUnlock,
  onError,
  setToast,
}: {
  token: string;
  canEdit?: boolean;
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
  const actionLockRef = useRef(false);

  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [price, setPrice] = useState("50");
  const [cat, setCat] = useState<MenuCat>("bottle");
  const [subcatId, setSubcatId] = useState("");
  const [image, setImage] = useState(MENU_IMAGE_OPTIONS[0].value);
  const [note, setNote] = useState("");
  const [inStock, setInStock] = useState(true);

  const formSubcats = subcatsForCat(subcatSnap.subcats, cat);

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
    setCat(item.cat);
    setSubcatId(effectiveSubcatId(item, subcatSnap.subcats, subcatSnap.assignments) ?? "");
    setImage(item.image);
    setNote(item.note);
    setInStock(item.inStock);
  };

  const openNew = (presetCat: MenuCat = "bottle", presetSubcat = "") => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("tap");
    setEditing(null);
    setCreating(true);
    setId(`item-${Date.now().toString(36).slice(-4)}`);
    setName("");
    setTag("เมนูใหม่");
    setPrice("50");
    setCat(presetCat);
    setSubcatId(presetSubcat);
    setImage(MENU_IMAGE_OPTIONS[0].value);
    setNote("");
    setInStock(true);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() =>
        document.getElementById("staff-menu-form")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || actionLockRef.current) return;
    unlockSfx();
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุราคาสินค้าให้ถูกต้อง (มากกว่า 0 บาท)", error: true });
      return;
    }
    actionLockRef.current = true;
    setBusy(true);
    try {
      await staffSaveMenuItem({
        data: {
          token,
          id,
          name,
          tag,
          price: numericPrice,
          cat,
          image,
          note,
          inStock,
        },
      });
      // Persist the subcat pick (also clears a stale one when the category changed).
      const wanted = subcatId && formSubcats.some((s) => s.id === subcatId) ? subcatId : null;
      const stored = subcatSnap.assignments[id] ?? null;
      if (wanted !== stored) {
        const snap = await staffAssignMenuSubcat({ data: { token, itemId: id, subcatId: wanted } });
        setSubcatSnapshot(snap);
      }
      shop.refreshMenu();
      playSfx("save");
      setEditing(null);
      setCreating(false);
      setToast({ msg: `บันทึก "${name}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const resetItem = async (itemId: string, itemName: string) => {
    if (!canEdit || actionLockRef.current) return;
    actionLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffResetMenuItem({ data: { token, id: itemId } });
      shop.refreshMenu();
      playSfx("remove");
      setEditing(null);
      setToast({ msg: `คืนค่า/ลบ "${itemName}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const toggleItemStock = async (item: LiveMenuItem) => {
    if (!canEdit || actionLockRef.current) return;
    actionLockRef.current = true;
    unlockSfx();
    setBusy(true);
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
          inStock: !item.inStock,
        },
      });
      shop.refreshMenu();
      playSfx("save");
      setToast({ msg: `${item.name}: ${!item.inStock ? "เปิดพร้อมขายแล้ว" : "ตั้งเป็นของหมดชั่วคราว"}` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  /** Shared runner for every subcat mutation: lock, push fresh snapshot to the store, sound + toast. */
  const runSubcat = async (
    fn: () => Promise<MenuSubcatSnapshot>,
    okMsg: string,
    sfx: "save" | "remove" = "save",
  ): Promise<boolean> => {
    if (!canEdit || actionLockRef.current) return false;
    actionLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const snap = await fn();
      setSubcatSnapshot(snap);
      shop.refreshMenu();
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

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-menu-panel">
      {/* Header Bar */}
      <div className="fy-card flex flex-wrap items-center justify-between gap-2.5 p-4">
        <div>
          <p className="text-sm font-bold tabular-nums text-[var(--fy-fg)]">
            สินค้าทั้งหมด ({shop.menu.length} รายการ)
          </p>
          <p className="text-xs tabular-nums text-[var(--fy-fg-m)]">
            เปิดขาย {shop.menu.filter((m) => m.inStock).length} · หมดชั่วคราว{" "}
            {shop.menu.filter((m) => !m.inStock).length} · หมวดย่อย {subcatSnap.subcats.length}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="fy-pill-btn !min-h-[44px] !px-4 !text-xs"
            onClick={() => openNew()}
            id="staff-menu-add"
          >
            <Plus size={14} /> เพิ่มสินค้าใหม่
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-1.5 text-xs font-medium text-[var(--fy-fg-m)]"
              id="staff-menu-readonly-badge"
            >
              <Lock size={12} />
              โหมดพนักงาน: ดูราคาและสถานะสินค้า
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

      {/* Owner Edit / Create Form */}
      {canEdit && (editing || creating) && (
        <form onSubmit={save} className="fy-card grid min-w-0 grid-cols-1 gap-3 border-[var(--fintech-cobalt)]/45 p-4" id="staff-menu-form">
          <p className="text-sm font-bold text-[var(--fy-fg)]">
            {creating ? "เพิ่มสินค้าใหม่" : `แก้ไขรายการ: ${editing?.name}`}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ชื่อสินค้า
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                id="menu-edit-name"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ราคา (บาท)
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-sm font-bold tabular-nums text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                type="number"
                min={1}
                max={9999}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                id="menu-edit-price"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ป้ายกำกับ
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                required
                id="menu-edit-tag"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              หมวดหมู่
              <select
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={cat}
                onChange={(e) => {
                  setCat(e.target.value as MenuCat);
                  setSubcatId("");
                }}
                id="menu-edit-cat"
              >
                <option value="bottle">น้ำสมุนไพร 1 ลิตร</option>
                <option value="flower">ดอกกัญชา</option>
                <option value="smoke">บุหรี่ซอง</option>
                <option value="addon">มิกเซอร์ & อุปกรณ์เสริม</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              หมวดย่อย
              <select
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none disabled:opacity-60"
                value={subcatId}
                onChange={(e) => setSubcatId(e.target.value)}
                disabled={formSubcats.length === 0}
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
          </div>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            รูปสินค้า
            <select
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              id="menu-edit-image"
            >
              {MENU_IMAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            คำอธิบายสั้น
            <input
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              id="menu-edit-note"
            />
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => {
                unlockSfx();
                playSfx("tap");
                setInStock(e.target.checked);
              }}
              className="size-4 accent-[#2A67E8] dark:accent-[#2D5BFF]"
              id="menu-edit-stock"
            />
            มีของพร้อมส่ง (เอาติ๊กออกเพื่อขึ้น “หมดชั่วคราว”)
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="fy-pill-btn !min-h-[44px] !px-5 !text-xs" disabled={busy} id="menu-edit-save">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} บันทึก
            </button>
            <button
              type="button"
              className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs"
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
              <button
                type="button"
                className="fy-ghost-btn ml-auto !min-h-[44px] !px-3.5 !text-xs text-rose-500"
                disabled={busy}
                onClick={() => void resetItem(editing.id, editing.name)}
                id="menu-edit-reset"
              >
                <RotateCcw size={13} /> {editing.isCustom ? "ลบรายการ" : "คืนค่าเดิม"}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Category → Subcategory → Items */}
      {MENU_CAT_ZONES.map((zone) => {
        const items = shop.menu.filter((m) => m.cat === zone.id);
        if (items.length === 0 && !canEdit) return null;
        return (
          <MenuZoneSection
            key={zone.id}
            zone={zone}
            items={items}
            snapshot={subcatSnap}
            canEdit={canEdit}
            busy={busy}
            actions={subcatActions}
            onToggleStock={(item) => void toggleItemStock(item)}
            onEdit={openEdit}
            onAddItem={(sid) => openNew(zone.id, sid)}
          />
        );
      })}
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
            className={`inline-flex size-11 items-center justify-center rounded-xl border transition active:scale-95 ${
              on ? "border-[#A6FF00] bg-[#A6FF00]/15" : "border-[rgba(0,166,81,0.35)] bg-[#050816]"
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
  busy,
  actions,
  onToggleStock,
  onEdit,
  onAddItem,
}: {
  zone: (typeof MENU_CAT_ZONES)[number];
  items: LiveMenuItem[];
  snapshot: MenuSubcatSnapshot;
  canEdit: boolean;
  busy: boolean;
  actions: SubcatActions;
  onToggleStock: (item: LiveMenuItem) => void;
  onEdit: (item: LiveMenuItem) => void;
  onAddItem: (subcatId: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<BadgeIconName>(SUBCAT_DEFAULT_ICON[zone.id]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [renameIcon, setRenameIcon] = useState<BadgeIconName>(SUBCAT_DEFAULT_ICON[zone.id]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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
      className="fy-card min-w-0 overflow-hidden"
      aria-label={zone.title}
      id={`staff-menu-zone-${zone.id}`}
      data-cat={zone.id}
    >
      {/* Category header */}
      <div className="flex items-center justify-between gap-2 border-b border-[rgba(0,166,81,0.35)] bg-[#0D1F10] px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <BadgeIcon name={zone.icon} size="md" />
          <div className="min-w-0">
            <h2 className="truncate text-xs font-bold text-white sm:text-sm">{zone.title}</h2>
            <p className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              {items.length} รายการ · {subcats.length} หมวดย่อย
            </p>
          </div>
        </div>
        {canEdit && (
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
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#A6FF00] px-3 text-xs font-extrabold text-[#050816] transition active:scale-95 disabled:opacity-50"
          >
            <BadgeIcon name="ui-plus" size="xs" />
            <span>สร้างหมวดย่อย</span>
          </button>
        )}
      </div>

      {/* Create subcat inline form */}
      {canEdit && adding && (
        <form
          onSubmit={submitNew}
          className="grid min-w-0 gap-2.5 border-b border-[rgba(0,166,81,0.35)] bg-[#050816] p-3 sm:px-4"
          id={`staff-subcat-create-${zone.id}`}
        >
          <label className="grid gap-1 text-xs font-semibold text-[#94A3B8]">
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition active:scale-95 disabled:opacity-50"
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
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[rgba(0,166,81,0.35)] px-4 text-xs font-bold text-[#94A3B8] hover:text-white"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      {/* Subcat filter chips */}
      {hasSubcats && (
        <div className="border-b border-[rgba(0,166,81,0.35)] px-3 py-2 sm:px-4">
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
        <p className="px-4 py-5 text-center text-xs text-[#94A3B8]">ยังไม่มีสินค้าในหมวดนี้</p>
      )}

      {visibleGroups.map((group) => {
        const sc = group.subcat;
        const idx = sc ? subcats.findIndex((s) => s.id === sc.id) : -1;
        const groupKey = sc?.id ?? "none";
        return (
          <div key={groupKey} className="min-w-0" id={`staff-subcat-group-${zone.id}-${groupKey}`}>
            {hasSubcats && (
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[rgba(0,166,81,0.2)] bg-[#0D1F10]/60 px-3 py-2 sm:px-4">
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
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] disabled:opacity-50"
                      >
                        <BadgeIcon name="ui-verify" size="xs" /> บันทึกชื่อ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx("tap");
                          setRenamingId(null);
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-xl border border-[rgba(0,166,81,0.35)] px-4 text-xs font-bold text-[#94A3B8] hover:text-white"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <BadgeIcon name={sc ? sc.icon : "ui-box-in"} size="sm" />
                      <p className={`truncate text-xs font-bold ${sc ? "text-[#FFC400]" : "text-[#94A3B8]"}`}>
                        {sc ? sc.name : "ไม่มีหมวดย่อย"}
                      </p>
                      <span className="shrink-0 rounded-full bg-[#050816] px-1.5 font-mono text-[10px] font-black tabular-nums text-white">
                        {group.items.length}
                      </span>
                    </div>
                    {canEdit && sc && (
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
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-500/60 bg-rose-500/15 px-2.5 text-[11px] font-extrabold text-rose-300"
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
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-[11px] text-[#94A3B8] sm:px-4">
                  <span>{sc ? "ยังไม่มีสินค้าในหมวดย่อยนี้ · เลือกหมวดย่อยที่แถวสินค้าเพื่อย้ายเข้ามา" : "ทุกสินค้าอยู่ในหมวดย่อยแล้ว"}</span>
                  {canEdit && sc && (
                    <button
                      type="button"
                      onClick={() => onAddItem(sc.id)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[rgba(0,166,81,0.35)] px-3 font-bold text-white"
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
                      canEdit={canEdit}
                      busy={busy}
                      subcats={subcats}
                      currentSubcat={sc?.id ?? ""}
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
    </section>
  );
}

function MenuItemRow({
  item,
  index,
  canEdit,
  busy,
  subcats,
  currentSubcat,
  onToggleStock,
  onEdit,
  onAssign,
}: {
  item: LiveMenuItem;
  index: number;
  canEdit: boolean;
  busy: boolean;
  subcats: MenuSubcat[];
  currentSubcat: string;
  onToggleStock: (item: LiveMenuItem) => void;
  onEdit: (item: LiveMenuItem) => void;
  onAssign: (subcatId: string | null) => void;
}) {
  return (
    <div id={`staff-menu-row-${item.id}`} className="min-w-0 px-3 py-2.5 transition hover:bg-[var(--fy-muted)]/50 sm:px-4">
      <div className="grid min-w-0 grid-cols-[36px_48px_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[48px_60px_minmax(0,1fr)_90px_96px]">
        <span className="font-mono text-xs tabular-nums text-[var(--fy-fg-m)]">
          #{String(index).padStart(2, "0")}
        </span>

        <div className="flex items-center">
          <button
            type="button"
            role="switch"
            aria-checked={item.inStock}
            disabled={!canEdit || busy}
            onClick={() => onToggleStock(item)}
            aria-label={`สลับสถานะ ${item.name}`}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition ${
              !canEdit ? "cursor-not-allowed opacity-65" : ""
            }`}
          >
            <span
              className={`relative inline-flex h-5.5 w-10 items-center rounded-full transition ${
                item.inStock ? "bg-[#10B981]" : "bg-slate-400/40"
              }`}
            >
              <span
                className={`inline-block size-4 transform rounded-full bg-white shadow transition ${
                  item.inStock ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={item.image}
            alt=""
            aria-hidden="true"
            width={36}
            height={36}
            loading="lazy"
            decoding="async"
            className="size-9 shrink-0 rounded-xl bg-[var(--fy-muted)] p-1 object-contain"
          />
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-[var(--fy-fg)] sm:text-sm">{item.name}</p>
              <BrandStatusBadge kind={item.inStock ? "ready" : "out-stock"} size="xs" />
            </div>
            <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
              <span className="font-mono font-bold tabular-nums text-[var(--fintech-cobalt)] sm:hidden">
                ฿{item.price} ·{" "}
              </span>
              {item.tag}
            </p>
          </div>
        </div>

        <span className="hidden text-right font-mono text-sm font-bold tabular-nums text-[var(--fy-fg)] sm:block">
          ฿{item.price}
        </span>

        <div className="flex justify-end">
          {canEdit ? (
            <button
              type="button"
              onClick={() => onEdit(item)}
              id={`staff-menu-edit-${item.id}`}
              className="fy-ghost-btn !min-h-[44px] !px-3 !text-xs"
            >
              <Pencil size={12} /> แก้ไข
            </button>
          ) : (
            <span className="text-[11px] text-[var(--fy-fg-m)]">ดูอย่างเดียว</span>
          )}
        </div>
      </div>

      {canEdit && subcats.length > 0 && (
        <label className="mt-1.5 flex min-w-0 items-center gap-2 pl-0 sm:pl-[116px]">
          <BadgeIcon name="ui-list" size="xs" />
          <span className="shrink-0 text-[11px] font-semibold text-[#94A3B8]">หมวดย่อย</span>
          <select
            value={currentSubcat}
            disabled={busy}
            onChange={(e) => onAssign(e.target.value || null)}
            id={`staff-menu-subcat-${item.id}`}
            aria-label={`หมวดย่อยของ ${item.name}`}
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[rgba(0,166,81,0.35)] bg-[#050816] px-2.5 text-base text-white focus:border-[#A6FF00] focus:outline-none disabled:opacity-60 sm:max-w-[260px] sm:text-xs"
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

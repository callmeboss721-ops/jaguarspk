import { useRef, useState, type FormEvent } from "react";
import { Loader2, Lock, Pencil, Plus, RotateCcw, Save } from "lucide-react";
import { MENU, type MenuCat } from "@/lib/catalog";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import { staffResetMenuItem, staffSaveMenuItem } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  BrandPngButton,
  BrandStatusBadge,
} from "@/components/ui/brand-locked-assets";

type Toast = { msg: string; error?: boolean } | null;

const MENU_IMAGE_OPTIONS = Array.from(
  new Map(MENU.map((m) => [m.image, { label: m.name, value: m.image }])).values(),
);

const MENU_CAT_ZONES: {
  id: MenuCat;
  title: string;
}[] = [
  { id: "bottle", title: "หมวดน้ำสมุนไพร 1 ลิตร" },
  { id: "flower", title: "หมวดดอกกัญชาคัดเกรด" },
  { id: "smoke", title: "หมวดบุหรี่ซอง (20+)" },
  { id: "addon", title: "หมวดมิกเซอร์ & อุปกรณ์เสริม" },
];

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
  const [editing, setEditing] = useState<LiveMenuItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const actionLockRef = useRef(false);

  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [price, setPrice] = useState("50");
  const [cat, setCat] = useState<MenuCat>("bottle");
  const [image, setImage] = useState(MENU_IMAGE_OPTIONS[0].value);
  const [note, setNote] = useState("");
  const [inStock, setInStock] = useState(true);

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
    setImage(item.image);
    setNote(item.note);
    setInStock(item.inStock);
  };

  const openNew = () => {
    if (!canEdit) return;
    unlockSfx();
    playSfx("tap");
    setEditing(null);
    setCreating(true);
    setId(`item-${Date.now().toString(36).slice(-4)}`);
    setName("");
    setTag("เมนูใหม่");
    setPrice("50");
    setCat("bottle");
    setImage(MENU_IMAGE_OPTIONS[0].value);
    setNote("");
    setInStock(true);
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
            {shop.menu.filter((m) => !m.inStock).length}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="fy-pill-btn !min-h-[38px] !px-4 !text-xs"
            onClick={openNew}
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
                className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                id="menu-edit-name"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ราคา (บาท)
              <input
                className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-sm font-bold tabular-nums text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ป้ายกำกับ
              <input
                className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                required
                id="menu-edit-tag"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              หมวดหมู่
              <select
                className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                value={cat}
                onChange={(e) => setCat(e.target.value as MenuCat)}
                id="menu-edit-cat"
              >
                <option value="bottle">น้ำสมุนไพร 1 ลิตร</option>
                <option value="flower">ดอกกัญชา</option>
                <option value="smoke">บุหรี่ซอง</option>
                <option value="addon">มิกเซอร์ & อุปกรณ์เสริม</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            รูปสินค้า
            <select
              className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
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
              className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              id="menu-edit-note"
            />
          </label>
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs font-semibold">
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
            <button type="submit" className="fy-pill-btn !min-h-[38px] !px-5 !text-xs" disabled={busy} id="menu-edit-save">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} บันทึก
            </button>
            <button
              type="button"
              className="fy-ghost-btn !min-h-[38px] !px-4 !text-xs"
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
                className="fy-ghost-btn ml-auto !min-h-[38px] !px-3.5 !text-xs text-rose-500"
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

      {/* Fintech Inventory Tables Grouped by Category */}
      {MENU_CAT_ZONES.map((zone) => {
        const items = shop.menu.filter((m) => m.cat === zone.id);
        if (items.length === 0) return null;

        return (
          <section key={zone.id} className="fy-card overflow-hidden" aria-label={zone.title}>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] px-4 py-3">
              <h2 className="truncate text-xs font-bold text-[var(--fy-fg)] sm:text-sm">
                {zone.title}
              </h2>
              <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--fy-fg-m)]">
                {items.length} รายการ
              </span>
            </div>

            <div className="grid grid-cols-[44px_54px_1fr_auto] items-center gap-2 border-b border-[var(--fy-border)] bg-[var(--fy-muted)]/45 px-3 py-2 text-[11px] font-semibold text-[var(--fy-fg-m)] sm:grid-cols-[56px_68px_1fr_90px_96px] sm:px-4">
              <span>รหัส</span>
              <span>สถานะ</span>
              <span>สินค้า</span>
              <span className="hidden text-right sm:block">ราคา</span>
              <span className="text-right">จัดการ</span>
            </div>

            <div className="divide-y divide-[var(--fy-border)]">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  id={`staff-menu-row-${item.id}`}
                  className="grid grid-cols-[44px_54px_1fr_auto] items-center gap-2 px-3 py-2.5 transition hover:bg-[var(--fy-muted)]/50 sm:grid-cols-[56px_68px_1fr_90px_96px] sm:px-4"
                >
                  <span className="font-mono text-xs tabular-nums text-[var(--fy-fg-m)]">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="flex items-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.inStock}
                      disabled={!canEdit || busy}
                      onClick={() => void toggleItemStock(item)}
                      aria-label={`สลับสถานะ ${item.name}`}
                      className={`inline-flex min-h-[40px] min-w-[44px] items-center justify-center rounded-xl transition ${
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-[var(--fy-fg)] sm:text-sm">
                          {item.name}
                        </p>
                        <BrandStatusBadge
                          kind={item.inStock ? "ready" : "out-stock"}
                          size="xs"
                        />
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
                        onClick={() => openEdit(item)}
                        id={`staff-menu-edit-${item.id}`}
                        className="fy-ghost-btn !min-h-[34px] !px-3 !text-xs"
                      >
                        <Pencil size={12} /> แก้ไข
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--fy-fg-m)]">ดูอย่างเดียว</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

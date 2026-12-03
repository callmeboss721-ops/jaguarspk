/**
 * Telegram card renderer (server-only). Builds JAGUAR SPK emerald-gold PNG cards from LIVE data:
 *  stockCard · summaryCard · orderCard · entryCard (PNG) and stockGif · orderGif · entryGif · summaryGif (animated count-up).
 * Assets (Kanit font, logo, 8 product thumbs) are inlined at build time, so nothing is read from disk at runtime.
 */
import boldUrl from "@/assets/bot/Kanit-Bold.ttf?inline";
import regUrl from "@/assets/bot/Kanit-Regular.ttf?inline";
import logoUrl from "@/assets/bot/logo.png?inline";
import type { StockRow } from "@/lib/stock.server";

const thumbs = import.meta.glob("/src/assets/bot/*.png", { query: "?inline", import: "default", eager: true }) as Record<string, string>;
const THUMB: Record<string, string> = {};
for (const [path, url] of Object.entries(thumbs)) {
  const name = path.split("/").pop()!.replace(".png", "");
  if (name !== "logo") THUMB[name] = url;
}

const GOLD = "#FFC400";
const EM = "#34d58a";
const RED = "#ff6b5e";
const ORANGE = "#ffa24a";
const MUTED = "#9db0a3";
const bahtF = (n: number) => `${n < 0 ? "-" : ""}฿${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const decode = (u: string) => Buffer.from(u.split(",")[1], "base64");

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = { type: string; props: Record<string, any> };
const h = (type: string, style: Record<string, any>, ...children: any[]): N => ({
  type,
  props: { style: type === "div" ? { display: "flex", ...style } : style, children: children.length === 1 ? children[0] : children },
});
const img = (src: string, w: number, hgt: number, style: Record<string, any> = {}): N => ({ type: "img", props: { src, width: w, height: hgt, style } });

/* Animation helpers: every card is a pure function of progress p (0→1). p = 1 is the static PNG. */
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const appear = (p: number, i: number, step = 0.12) => Math.min(1, Math.max(0, (p - i * step) * 2.2));
const ANIM = { on: false };

function frame(w: number, hgt: number, children: any[], p = 1): N {
  const shine = ANIM.on
    ? [h("div", { position: "absolute", top: -60, left: -320 + p * (w + 520), width: 130, height: hgt + 200, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.12), rgba(255,255,255,0))", transform: "rotate(16deg)" })]
    : [];
  return h(
    "div",
    {
      width: w,
      height: hgt,
      padding: 18,
      boxSizing: "border-box",
      background: "#050816",
      fontFamily: "Kanit",
      color: "#fff",
    },
    h(
      "div",
      {
        flex: 1,
        boxSizing: "border-box",
        flexDirection: "column",
        borderRadius: 34,
        border: `3px solid ${GOLD}`,
        padding: "30px 40px",
        background: "linear-gradient(135deg, #0a3a1f 0%, #07140c 38%, #050816 100%)",
        position: "relative",
        overflow: "hidden",
      },
      ...children,
      ...shine,
    ),
  );
}

function header(title: string, sub: string, badge?: string, p = 1): N {
  const live = badge === "LIVE" || badge === "NEW";
  const pulse = ANIM.on ? 0.35 + 0.65 * Math.abs(Math.sin(p * Math.PI * 3)) : 1;
  return h(
    "div",
    { alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
    h(
      "div",
      { alignItems: "center" },
      img(logoUrl, 217, 96, { marginRight: 22, objectFit: "contain" }),
      h("div", { flexDirection: "column", opacity: ANIM.on ? Math.min(1, p * 4) : 1, marginLeft: ANIM.on ? Math.round((1 - Math.min(1, p * 4)) * -24) : 0 }, h("div", { fontSize: 46, fontWeight: 700, lineHeight: 1.1 }, title), h("div", { fontSize: 22, color: MUTED }, `${sub}${ANIM.on ? "  ·  อัปเดตล่าสุด" : ""}`)),
    ),
    badge
      ? h(
          "div",
          { alignItems: "center", padding: "8px 22px", borderRadius: 40, border: `2px solid ${GOLD}`, color: GOLD, fontSize: 24, fontWeight: 700, background: "rgba(255,196,0,.1)" },
          live ? h("div", { width: 14, height: 14, borderRadius: 7, background: EM, marginRight: 10, opacity: pulse }) : h("div", {}),
          badge,
        )
      : h("div", {}),
  );
}

function pill(text: string, color: string): N {
  return h("div", { padding: "3px 14px", borderRadius: 20, fontSize: 19, fontWeight: 700, color, border: `2px solid ${color}`, background: "rgba(0,0,0,.35)" }, text);
}

function stat(label: string, value: string, color: string): N {
  return h(
    "div",
    { flex: 1, flexDirection: "column", padding: "16px 24px", borderRadius: 24, border: "2px solid rgba(255,196,0,.45)", background: "rgba(255,255,255,.04)", marginRight: 16 },
    h("div", { fontSize: 22, color: MUTED }, label),
    h("div", { fontSize: 58, fontWeight: 700, color, lineHeight: 1.15 }, value),
  );
}

const FONTS = () => [
  { name: "Kanit", data: decode(regUrl), weight: 400 as const, style: "normal" as const },
  { name: "Kanit", data: decode(boldUrl), weight: 700 as const, style: "normal" as const },
];

async function toPng(tree: N, w: number, hgt: number): Promise<Buffer> {
  const [{ default: satori }, { Resvg }] = await Promise.all([import("satori"), import("@resvg/resvg-js")]);
  const svg = await satori(tree as any, { width: w, height: hgt, fonts: FONTS() });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: w } }).render().asPng());
}

export type Gif = { gif: Buffer; width: number; height: number };

/** Render build(p) for p in (0,1] into an animated GIF (count-up text, slide-ins, shine). Last frame holds. */
async function toGif(build: (p: number) => { tree: N; w: number; h: number }, outW = 800, frames = 10, hold = 4000): Promise<Gif> {
  const [{ default: satori }, { Resvg }, gifMod] = await Promise.all([import("satori"), import("@resvg/resvg-js"), import("gifenc")]);
  let gm: any = gifMod;
  for (let k = 0; k < 3 && !gm.GIFEncoder && gm.default; k++) gm = gm.default;
  const { GIFEncoder, quantize, applyPalette } = gm as typeof import("gifenc");
  const fonts = FONTS();
  ANIM.on = true;
  let W = 0,
    H = 0;
  let trees: N[];
  try {
    trees = Array.from({ length: frames }, (_, i) => {
      const r = build((i + 1) / frames);
      W = r.w;
      H = r.h;
      return r.tree;
    });
  } finally {
    ANIM.on = false;
  }
  const oh = Math.round((H * outW) / W);
  const pix = await Promise.all(
    trees.map(async (t) => {
      const svg = await satori(t as any, { width: W, height: H, fonts });
      const r = new Resvg(svg, { fitTo: { mode: "width", value: outW } }).render();
      return { px: new Uint8Array(r.pixels), w: r.width, h: r.height };
    }),
  );
  const enc = GIFEncoder();
  pix.forEach(({ px, w, h: hh }, i) => {
    const palette = quantize(px, 128);
    enc.writeFrame(applyPalette(px, palette), w, hh, { palette, delay: i === frames - 1 ? hold : 80 });
  });
  enc.finish();
  return { gif: Buffer.from(enc.bytes()), width: outW, height: pix[0]?.h ?? oh };
}

const thumbOf = (r: Pick<StockRow, "image">) => THUMB[(r.image.split("/").pop() ?? "").replace(/\.\w+$/, "")];
const nowTh = () =>
  new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " น.";

export function stockTag(r: StockRow): { text: string; color: string } {
  if (!r.tracked) return { text: "ไม่ติดตาม", color: MUTED };
  if (r.qty <= 0) return { text: "หมด", color: RED };
  if (r.qty <= r.low) return { text: "ใกล้หมด", color: ORANGE };
  return { text: "พร้อมส่ง", color: EM };
}

/* ---- Stock board: logo + product images + live stock tags ---- */
function stockTree(rows: StockRow[], title: string, p: number) {
  const items = rows.slice(0, 16);
  const cols = 4;
  const nRows = Math.max(1, Math.ceil(items.length / cols));
  const W = 1280;
  const cellH = 250;
  const H = 36 + 116 + 20 + nRows * (cellH + 14) + 60;
  const k = ease(p);
  const cells = items.map((r, i) => {
    const tag = stockTag(r);
    const t = thumbOf(r);
    const a = ANIM.on ? appear(p, i, 0.05) : 1;
    return h(
      "div",
      {
        width: 274,
        boxSizing: "border-box",
        height: cellH,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 10px",
        borderRadius: 24,
        marginRight: 14,
        marginBottom: 14,
        border: `2px solid ${tag.color === EM ? "rgba(255,196,0,.4)" : tag.color}`,
        background: "rgba(255,255,255,.04)",
        opacity: a,
        marginTop: Math.round((1 - a) * 24),
      },
      t ? img(t, 120, 120) : h("div", { width: 120, height: 120, borderRadius: 20, background: "rgba(255,255,255,.08)" }),
      h("div", { fontSize: 22, fontWeight: 700, textAlign: "center", lineHeight: 1.1 }, r.name.slice(0, 18)),
      h(
        "div",
        { alignItems: "center" },
        pill(tag.text, tag.color),
        r.tracked ? h("div", { fontSize: 30, fontWeight: 700, marginLeft: 12, color: tag.color }, String(Math.round(r.qty * k))) : h("div", {}),
      ),
    );
  });
  const grid: N[] = [];
  for (let i = 0; i < cells.length; i += cols) grid.push(h("div", {}, ...cells.slice(i, i + cols)));
  const low = rows.filter((r) => r.tracked && r.qty <= r.low).length;
  return { tree: frame(W, H, [header(title, nowTh(), low ? `ใกล้หมด ${low}` : "LIVE", p), h("div", { flexDirection: "column" }, ...grid)], p), w: W, h: H };
}
export async function stockCard(rows: StockRow[], title = "สต๊อกสินค้า"): Promise<Buffer> {
  const t = stockTree(rows, title, 1);
  return toPng(t.tree, t.w, t.h);
}
export const stockGif = (rows: StockRow[], title = "สต๊อกสินค้า") => toGif((p) => stockTree(rows, title, p), 800);

export type SummaryData = {
  income: number;
  expense: number;
  orders: number;
  pending: number;
  slips: number;
  days: { date: string; income: number }[];
  topCats: { cat: string; amount: number }[];
  cash: number;
  top: { name: string; qty: number; amount: number }[];
};

export async function summaryCard(d: SummaryData, title = "สรุปยอดวันนี้"): Promise<Buffer> {
  const W = 1280,
    H = 720;
  const net = d.income - d.expense;
  const max = Math.max(1, ...d.days.map((x) => x.income));
  const dayName = (s: string) => ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"][new Date(s + "T12:00:00").getDay()];
  const bars = d.days.map((x, i) =>
    h(
      "div",
      { flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width: 70, marginRight: 14, height: 190 },
      h("div", { fontSize: 15, color: MUTED }, x.income > 0 ? `${Math.round(x.income / 100) / 10}k` : ""),
      h("div", {
        width: 56,
        height: Math.max(6, Math.round((x.income / max) * 140)),
        borderRadius: 10,
        background: i === d.days.length - 1 ? `linear-gradient(${GOLD}, #b88a1a)` : `linear-gradient(${EM}, #078a4d)`,
      }),
      h("div", { fontSize: 19, color: MUTED, marginTop: 6 }, dayName(x.date)),
    ),
  );
  return toPng(
    frame(W, H, [
      header(title, nowTh(), "LIVE"),
      h("div", { marginBottom: 18 }, stat("รายรับ", bahtF(d.income), EM), stat("รายจ่าย", bahtF(d.expense), ORANGE), stat("คงเหลือสุทธิ", bahtF(net), net >= 0 ? GOLD : RED)),
      h(
        "div",
        { flex: 1, justifyContent: "space-between" },
        h("div", {}, ...bars),
        h(
          "div",
          { flexDirection: "column", width: 380 },
          h("div", { fontSize: 22, color: MUTED, marginBottom: 6 }, "รายจ่ายหลัก"),
          ...(d.topCats.length ? d.topCats.slice(0, 3) : [{ cat: "ยังไม่มีรายจ่าย", amount: 0 }]).map((c) =>
            h("div", { justifyContent: "space-between", fontSize: 24, marginBottom: 4 }, h("div", {}, c.cat), h("div", { color: ORANGE, fontWeight: 700 }, c.amount ? bahtF(c.amount) : "")),
          ),
          h("div", { marginTop: 14 }, pill(`ออเดอร์ ${d.orders}`, GOLD), h("div", { width: 10 }), pill(`ค้างส่ง ${d.pending}`, d.pending ? ORANGE : EM), h("div", { width: 10 }), pill(`สลิป ${d.slips}`, EM)),
        ),
      ),
    ]),
    W,
    H,
  );
}

/* ---- New order ---- */
type OrderIn = { code: string; total: number; area: string | null; items: { name: string; qty: number; image?: string }[] };
function orderTree(o: OrderIn, p: number) {
  const W = 1280;
  const shown = o.items.slice(0, 5);
  const H = Math.max(520, 36 + 116 + 20 + shown.length * 84 + 150);
  const k = ease(p);
  const rows = shown.map((i, n) => {
    const t = i.image ? THUMB[(i.image.split("/").pop() ?? "").replace(/\.\w+$/, "")] : undefined;
    const a = ANIM.on ? appear(p, n, 0.1) : 1;
    return h(
      "div",
      { alignItems: "center", justifyContent: "space-between", padding: "6px 22px", borderRadius: 20, marginBottom: 10, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,196,0,.3)", opacity: a, marginLeft: Math.round((1 - a) * 60) },
      h("div", { alignItems: "center" }, t ? img(t, 64, 64, { marginRight: 16 }) : h("div", { width: 64, height: 64, marginRight: 16 }), h("div", { fontSize: 30, fontWeight: 700 }, i.name.slice(0, 26))),
      h("div", { fontSize: 38, fontWeight: 700, color: GOLD }, `×${i.qty}`),
    );
  });
  return {
    tree: frame(
      W,
      H,
      [
        header(`ออเดอร์ใหม่ ${o.code}`, nowTh(), "NEW", p),
        h("div", { flexDirection: "column" }, ...rows),
        h(
          "div",
          { justifyContent: "space-between", alignItems: "center", marginTop: 8 },
          h("div", { fontSize: 26, color: MUTED }, o.area ? `จัดส่ง: ${o.area.slice(0, 40)}` : "รับหน้าร้าน"),
          h("div", { fontSize: 64, fontWeight: 700, color: GOLD }, bahtF(o.total * k)),
        ),
      ],
      p,
    ),
    w: W,
    h: H,
  };
}
export async function orderCard(o: OrderIn): Promise<Buffer> {
  const t = orderTree(o, 1);
  return toPng(t.tree, t.w, t.h);
}
export const orderGif = (o: OrderIn) => toGif((p) => orderTree(o, p), 800);

/* ---- Entry confirmation (income / expense logged from chat) ---- */
type EntryIn = { kind: "income" | "expense"; amount: number; category: string; note: string | null; by: string };
function entryTree(e: EntryIn, today: { income: number; expense: number }, p: number) {
  const W = 1280,
    H = 520;
  const isExp = e.kind === "expense";
  const k = ease(p);
  return {
    tree: frame(
      W,
      H,
      [
        header(isExp ? "บันทึกรายจ่ายแล้ว" : "บันทึกรายรับแล้ว", nowTh(), isExp ? "EXPENSE" : "INCOME", p),
        h(
          "div",
          { flex: 1, alignItems: "center", justifyContent: "space-between" },
          h("div", { flexDirection: "column" }, h("div", { fontSize: 30, color: MUTED }, e.category), h("div", { fontSize: 100, fontWeight: 700, color: isExp ? ORANGE : EM, lineHeight: 1.1 }, bahtF(e.amount * k)), h("div", { fontSize: 24, color: MUTED }, `${e.note ? e.note.slice(0, 40) + " · " : ""}โดย ${e.by}`)),
          h("div", { flexDirection: "column", width: 360 }, stat("รายรับวันนี้", bahtF(today.income * k), EM), h("div", { height: 12 }), stat("รายจ่ายวันนี้", bahtF(today.expense * k), ORANGE)),
        ),
      ],
      p,
    ),
    w: W,
    h: H,
  };
}
export async function entryCard(e: EntryIn, today: { income: number; expense: number }): Promise<Buffer> {
  const t = entryTree(e, today, 1);
  return toPng(t.tree, t.w, t.h);
}
export const entryGif = (e: EntryIn, today: { income: number; expense: number }) => toGif((p) => entryTree(e, today, p), 800);

/* ---------------- Animated summary banner (GIF) ---------------- */

export type BannerEntry = { kind: "income" | "expense"; amount: number; category: string; note: string | null; by: string };

function bannerTree(d: SummaryData, e: BannerEntry | null, p: number): N {
  const W = 800,
    H = 450;
  const k = ease(p);
  const inc = Math.round(d.income * k),
    exp = Math.round(d.expense * k),
    net = inc - exp;
  const other = Math.max(0, d.income - d.cash);
  const mx = Math.max(1, d.cash, other);
  const days = d.days;
  const dmax = Math.max(1, ...days.map((x) => x.income));
  const isExp = e?.kind === "expense";
  const rowIn = (i: number) => Math.min(1, Math.max(0, p * 1.6 - i * 0.22));
  const kpi = (label: string, v: number, color: string) =>
    h("div", { flex: 1, flexDirection: "column", padding: "8px 14px", borderRadius: 16, border: "2px solid rgba(255,196,0,.45)", background: "rgba(255,255,255,.05)", marginRight: 10 }, h("div", { fontSize: 14, color: MUTED }, label), h("div", { fontSize: 34, fontWeight: 700, color, lineHeight: 1.1 }, bahtF(v)));
  const shineX = -260 + p * 1200;
  return h(
    "div",
    { width: W, height: H, padding: 10, boxSizing: "border-box", background: "#050816", fontFamily: "Kanit", color: "#fff", position: "relative" },
    h(
      "div",
      { flex: 1, boxSizing: "border-box", flexDirection: "column", borderRadius: 24, border: `2px solid ${GOLD}`, padding: "14px 22px", background: "linear-gradient(135deg, #0a3a1f 0%, #07140c 38%, #050816 100%)", position: "relative", overflow: "hidden" },
      h(
        "div",
        { alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
        h("div", { alignItems: "center" }, img(logoUrl, 108, 48, { marginRight: 12 }), h("div", { flexDirection: "column" }, h("div", { fontSize: 26, fontWeight: 700, lineHeight: 1.05 }, "สรุปยอดวันนี้"), h("div", { fontSize: 13, color: MUTED }, nowTh()))),
        e
          ? h("div", { alignItems: "center", padding: "6px 16px", borderRadius: 30, border: `2px solid ${isExp ? ORANGE : EM}`, background: "rgba(0,0,0,.4)", opacity: Math.min(1, p * 3), fontSize: 17, fontWeight: 700, color: isExp ? ORANGE : EM }, `บันทึกแล้ว  ${e.category} ${isExp ? "-" : "+"}${bahtF(e.amount)}${e.note ? " · " + e.note.slice(0, 14) : ""}`)
          : h("div", {}),
      ),
      h("div", { marginBottom: 8 }, kpi("รายรับ", inc, EM), kpi("รายจ่าย", exp, ORANGE), kpi("คงเหลือสุทธิ", net, net >= 0 ? GOLD : RED)),
      h(
        "div",
        { flex: 1, justifyContent: "space-between" },
        h(
          "div",
          { flexDirection: "column", width: 270 },
          h("div", { fontSize: 14, color: MUTED, marginBottom: 4 }, "ขายดีวันนี้"),
          ...(d.top.length ? d.top : [{ name: "ยังไม่มีออเดอร์", qty: 0, amount: 0 }]).slice(0, 4).map((t, i) =>
            h("div", { justifyContent: "space-between", fontSize: 17, marginBottom: 3, opacity: rowIn(i), marginLeft: Math.round((1 - rowIn(i)) * 30) }, h("div", {}, `${t.name.slice(0, 16)}${t.qty ? " ×" + t.qty : ""}`), h("div", { color: GOLD, fontWeight: 700 }, t.amount ? bahtF(t.amount) : "")),
          ),
        ),
        h(
          "div",
          { flexDirection: "column", width: 200 },
          h("div", { fontSize: 14, color: MUTED, marginBottom: 4 }, "ช่องทางรับเงิน"),
          ...[["เงินสด", d.cash, EM], ["โอน/QR", other, GOLD]].map(([l, v, c]) =>
            h("div", { flexDirection: "column", marginBottom: 6 }, h("div", { justifyContent: "space-between", fontSize: 14 }, h("div", {}, String(l)), h("div", { fontWeight: 700 }, bahtF(Number(v) * k))), h("div", { height: 9, borderRadius: 6, background: "rgba(255,255,255,.1)" }, h("div", { height: 9, borderRadius: 6, width: Math.max(4, Math.round((Number(v) / mx) * 200 * k)), background: String(c) }))),
          ),
          h("div", { marginTop: 2 }, pill(`ออเดอร์ ${d.orders}`, GOLD), h("div", { width: 6 }), pill(`ค้าง ${d.pending}`, d.pending ? ORANGE : EM)),
        ),
        h(
          "div",
          { alignItems: "flex-end", width: 250 },
          ...days.map((x, i) =>
            h("div", { flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width: 32, marginRight: 4, height: 120 }, h("div", { width: 26, height: Math.max(4, Math.round((x.income / dmax) * 90 * k)), borderRadius: 6, background: i === days.length - 1 ? `linear-gradient(${GOLD}, #b88a1a)` : `linear-gradient(${EM}, #078a4d)` }), h("div", { fontSize: 11, color: MUTED, marginTop: 3 }, ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"][new Date(x.date + "T12:00:00").getDay()])),
          ),
        ),
      ),
      h("div", { position: "absolute", top: -40, left: shineX, width: 90, height: 600, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.13), rgba(255,255,255,0))", transform: "rotate(18deg)" }),
    ),
  );
}

/** Animated count-up summary banner as a GIF (Telegram plays it inline as an animation). */
export const summaryGif = (d: SummaryData, entry: BannerEntry | null): Promise<Gif> => toGif((p) => ({ tree: bannerTree(d, entry, p), w: 800, h: 450 }), 800, 10, 3500);

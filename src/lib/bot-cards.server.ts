/**
 * Telegram card renderer (server-only). Builds JAGUAR SPK emerald-gold PNG cards from LIVE data:
 *  stockCard · summaryCard · orderCard · expenseCard.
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

function frame(w: number, hgt: number, children: any[]): N {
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
      },
      ...children,
    ),
  );
}

function header(title: string, sub: string, badge?: string): N {
  return h(
    "div",
    { alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
    h(
      "div",
      { alignItems: "center" },
      img(logoUrl, 217, 96, { marginRight: 22, objectFit: "contain" }),
      h("div", { flexDirection: "column" }, h("div", { fontSize: 46, fontWeight: 700, lineHeight: 1.1 }, title), h("div", { fontSize: 22, color: MUTED }, sub)),
    ),
    badge
      ? h("div", { padding: "8px 22px", borderRadius: 40, border: `2px solid ${GOLD}`, color: GOLD, fontSize: 24, fontWeight: 700, background: "rgba(255,196,0,.1)" }, badge)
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

async function toPng(tree: N, w: number, hgt: number): Promise<Buffer> {
  const [{ default: satori }, { Resvg }] = await Promise.all([import("satori"), import("@resvg/resvg-js")]);
  const svg = await satori(tree as any, {
    width: w,
    height: hgt,
    fonts: [
      { name: "Kanit", data: decode(regUrl), weight: 400, style: "normal" },
      { name: "Kanit", data: decode(boldUrl), weight: 700, style: "normal" },
    ],
  });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: w } }).render().asPng());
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

/** Product board: logo + 8 product images + live stock tags. */
export async function stockCard(rows: StockRow[], title = "สต๊อกสินค้า"): Promise<Buffer> {
  const items = rows.slice(0, 12);
  const cols = 4;
  const nRows = Math.max(1, Math.ceil(items.length / cols));
  const W = 1280;
  const cellH = 250;
  const H = 36 + 116 + 20 + nRows * (cellH + 14) + 60;
  const cells = items.map((r) => {
    const tag = stockTag(r);
    const t = thumbOf(r);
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
      },
      t ? img(t, 120, 120) : h("div", { width: 120, height: 120, borderRadius: 20, background: "rgba(255,255,255,.08)" }),
      h("div", { fontSize: 22, fontWeight: 700, textAlign: "center", lineHeight: 1.1 }, r.name.slice(0, 18)),
      h(
        "div",
        { alignItems: "center" },
        pill(tag.text, tag.color),
        r.tracked ? h("div", { fontSize: 30, fontWeight: 700, marginLeft: 12, color: tag.color }, String(r.qty)) : h("div", {}),
      ),
    );
  });
  const grid: N[] = [];
  for (let i = 0; i < cells.length; i += cols) grid.push(h("div", {}, ...cells.slice(i, i + cols)));
  const low = rows.filter((r) => r.tracked && r.qty <= r.low).length;
  return toPng(
    frame(W, H, [
      header(title, nowTh(), low ? `ใกล้หมด ${low}` : "สต๊อกปกติ"),
      h("div", { flexDirection: "column" }, ...grid),
    ]),
    W,
    H,
  );
}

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

export async function orderCard(o: { code: string; total: number; area: string | null; items: { name: string; qty: number; image?: string }[] }): Promise<Buffer> {
  const W = 1280;
  const shown = o.items.slice(0, 5);
  const H = Math.max(520, 36 + 116 + 20 + shown.length * 84 + 150);
  const rows = shown.map((i) => {
    const t = i.image ? THUMB[(i.image.split("/").pop() ?? "").replace(/\.\w+$/, "")] : undefined;
    return h(
      "div",
      { alignItems: "center", justifyContent: "space-between", padding: "6px 22px", borderRadius: 20, marginBottom: 10, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,196,0,.3)" },
      h("div", { alignItems: "center" }, t ? img(t, 64, 64, { marginRight: 16 }) : h("div", { width: 64, height: 64, marginRight: 16 }), h("div", { fontSize: 30, fontWeight: 700 }, i.name.slice(0, 26))),
      h("div", { fontSize: 38, fontWeight: 700, color: GOLD }, `×${i.qty}`),
    );
  });
  return toPng(
    frame(W, H, [
      header(`ออเดอร์ใหม่ ${o.code}`, nowTh(), "NEW"),
      h("div", { flexDirection: "column" }, ...rows),
      h(
        "div",
        { justifyContent: "space-between", alignItems: "center", marginTop: 8 },
        h("div", { fontSize: 26, color: MUTED }, o.area ? `จัดส่ง: ${o.area.slice(0, 40)}` : "รับหน้าร้าน"),
        h("div", { fontSize: 64, fontWeight: 700, color: GOLD }, bahtF(o.total)),
      ),
    ]),
    W,
    H,
  );
}

/** Confirmation after logging an income/expense entry from chat. */
export async function entryCard(e: { kind: "income" | "expense"; amount: number; category: string; note: string | null; by: string }, today: { income: number; expense: number }): Promise<Buffer> {
  const W = 1280,
    H = 520;
  const isExp = e.kind === "expense";
  return toPng(
    frame(W, H, [
      header(isExp ? "บันทึกรายจ่ายแล้ว" : "บันทึกรายรับแล้ว", nowTh(), isExp ? "EXPENSE" : "INCOME"),
      h(
        "div",
        { flex: 1, alignItems: "center", justifyContent: "space-between" },
        h("div", { flexDirection: "column" }, h("div", { fontSize: 30, color: MUTED }, e.category), h("div", { fontSize: 100, fontWeight: 700, color: isExp ? ORANGE : EM, lineHeight: 1.1 }, bahtF(e.amount)), h("div", { fontSize: 24, color: MUTED }, `${e.note ? e.note.slice(0, 40) + " · " : ""}โดย ${e.by}`)),
        h("div", { flexDirection: "column", width: 360 }, stat("รายรับวันนี้", bahtF(today.income), EM), h("div", { height: 12 }), stat("รายจ่ายวันนี้", bahtF(today.expense), ORANGE)),
      ),
    ]),
    W,
    H,
  );
}

/* ---------------- Animated summary banner (GIF) ---------------- */
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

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
export async function summaryGif(d: SummaryData, entry: BannerEntry | null): Promise<{ gif: Buffer; width: number; height: number }> {
  const [{ default: satori }, { Resvg }, gifMod] = await Promise.all([import("satori"), import("@resvg/resvg-js"), import("gifenc")]);
  let gm: any = gifMod;
  for (let k = 0; k < 3 && !gm.GIFEncoder && gm.default; k++) gm = gm.default;
  const { GIFEncoder, quantize, applyPalette } = gm as typeof import("gifenc");
  const fonts = [
    { name: "Kanit", data: decode(regUrl), weight: 400 as const, style: "normal" as const },
    { name: "Kanit", data: decode(boldUrl), weight: 700 as const, style: "normal" as const },
  ];
  const W = 800,
    H = 450,
    FRAMES = 10;
  const ps = Array.from({ length: FRAMES }, (_, i) => (i + 1) / FRAMES);
  const frames = await Promise.all(
    ps.map(async (p) => {
      const svg = await satori(bannerTree(d, entry, p) as any, { width: W, height: H, fonts });
      return new Uint8Array(new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().pixels);
    }),
  );
  const gif = GIFEncoder();
  frames.forEach((px, i) => {
    const palette = quantize(px, 128);
    gif.writeFrame(applyPalette(px, palette), W, H, { palette, delay: i === FRAMES - 1 ? 3500 : 90 });
  });
  gif.finish();
  return { gif: Buffer.from(gif.bytes()), width: W, height: H };
}

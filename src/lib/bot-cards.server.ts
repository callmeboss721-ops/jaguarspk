/**
 * Telegram card renderer (server-only).
 * Atelier Octane 3D edition — carbon-emerald studio backdrop, double-bevel gold frame,
 * crowned Jaguar 3D emblem, Octane 3D product photography & animated count-up GIFs.
 *
 * Exports:
 *  stockCard · summaryCard · orderCard · entryCard (static 1280px PNG)
 *  stockGif  · summaryGif  · orderGif  · entryGif  (animated 960px GIF)
 */
import boldUrl from "@/assets/bot/Kanit-Bold.ttf?inline";
import regUrl from "@/assets/bot/Kanit-Regular.ttf?inline";
import logoUrl from "@/assets/bot/logo.png?inline";
import bgUrl from "@/assets/bot/ui/bg.jpg?inline";
import emblemUrl from "@/assets/bot/ui/emblem.png?inline";
import rewardUrl from "@/assets/bot/ui/reward.png?inline";
import riderUrl from "@/assets/bot/ui/rider.png?inline";
import vaultUrl from "@/assets/bot/ui/vault.png?inline";
import vipUrl from "@/assets/bot/ui/vip.png?inline";
import type { StockRow } from "@/lib/stock.server";
import type { SaleReceiptData } from "@/lib/batch-constants";

const thumbs = import.meta.glob("/src/assets/bot/*.png", { query: "?inline", import: "default", eager: true }) as Record<string, string>;
const THUMB: Record<string, string> = {};
for (const [path, url] of Object.entries(thumbs)) {
  const name = path.split("/").pop()!.replace(".png", "");
  if (name !== "logo") THUMB[name] = url;
}

const GOLD = "#E8C35E";
const GOLD_HI = "#FFF1B8";
const GOLD_LO = "#8F6A1A";
const EM = "#2EE88A";
const EM_LO = "#056E3B";
const RED = "#FF6B6B";
const ORANGE = "#FFB057";
const TEXT_SUB = "#9BB5A6";
const DARK = "#030706";

const bahtF = (n: number) => `${n < 0 ? "-" : ""}฿${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const decode = (u: string) => Buffer.from(u.split(",")[1], "base64");

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = { type: string; props: Record<string, any> };
const h = (type: string, style: Record<string, any>, ...children: any[]): N => ({
  type,
  props: { style: type === "div" ? { display: "flex", ...style } : style, children: children.length === 1 ? children[0] : children },
});
const img = (src: string, w: number, hgt: number, style: Record<string, any> = {}): N => ({
  type: "img",
  props: { src, width: w, height: hgt, style },
});

const ANIM = { on: false };

/** Minimal hairline gold corner ticks (v2.0 Obsidian Glass). */
function cornerPins(): N[] {
  const s = 18;
  const off = 14;
  const base = { position: "absolute", width: s, height: s, opacity: 0.65 };
  return [
    h("div", { ...base, top: off, left: off, borderTop: `2px solid ${GOLD_HI}`, borderLeft: `2px solid ${GOLD_HI}`, borderTopLeftRadius: 6 }),
    h("div", { ...base, top: off, right: off, borderTop: `2px solid ${GOLD_HI}`, borderRight: `2px solid ${GOLD_HI}`, borderTopRightRadius: 6 }),
    h("div", { ...base, bottom: off, left: off, borderBottom: `2px solid ${GOLD_HI}`, borderLeft: `2px solid ${GOLD_HI}`, borderBottomLeftRadius: 6 }),
    h("div", { ...base, bottom: off, right: off, borderBottom: `2px solid ${GOLD_HI}`, borderRight: `2px solid ${GOLD_HI}`, borderBottomRightRadius: 6 }),
  ];
}

/** Obsidian Glass v2.0 outer shell — ultra-clean 1.5px metallic gold hairline rim, deep emerald-obsidian lighting & subtle studio depth. */
function frame(w: number, hgt: number, children: any[], p = 1, watermark = true): N {
  const innerW = w - 28;
  const innerH = hgt - 28;
  const shine = ANIM.on
    ? [
        h("div", {
          position: "absolute",
          top: -80,
          left: -360 + p * (w + 620),
          width: 140,
          height: hgt + 240,
          background: "linear-gradient(90deg, rgba(255,241,184,0), rgba(255,241,184,.12), rgba(255,241,184,0))",
          transform: "rotate(18deg)",
        }),
      ]
    : [];

  return h(
    "div",
    {
      width: w,
      height: hgt,
      padding: 14,
      boxSizing: "border-box",
      background: `linear-gradient(150deg, #07120d 0%, ${DARK} 55%, #060d0a 100%)`,
      fontFamily: "Kanit",
      color: "#F6F3EC",
    },
    h(
      "div",
      {
        width: innerW,
        height: innerH,
        boxSizing: "border-box",
        borderRadius: 32,
        padding: 2,
        background: `linear-gradient(135deg, ${GOLD_HI} 0%, ${GOLD} 24%, rgba(143,106,26,.45) 52%, ${GOLD} 78%, ${GOLD_HI} 100%)`,
      },
      h(
        "div",
        {
          flex: 1,
          boxSizing: "border-box",
          flexDirection: "column",
          borderRadius: 30,
          padding: "24px 34px 20px 34px",
          background: "#040b08",
          position: "relative",
          overflow: "hidden",
        },
        // Subtle carbon-emerald backdrop at low opacity for Obsidian Glass clarity
        img(bgUrl, innerW, innerH, { position: "absolute", top: 0, left: 0, objectFit: "cover", opacity: 0.42 }),
        // Asymmetric emerald + champagne gold studio rim lighting
        h("div", {
          position: "absolute",
          top: 0,
          left: 0,
          width: innerW,
          height: innerH,
          background:
            "radial-gradient(circle at 14% 4%, rgba(46,232,138,.20) 0%, rgba(4,11,8,0) 48%), radial-gradient(circle at 88% 12%, rgba(232,195,94,.16) 0%, rgba(4,11,8,0) 44%), linear-gradient(180deg, rgba(3,8,6,.25) 0%, rgba(3,7,6,.82) 100%)",
        }),
        // Subtle crowned jaguar crest watermark
        ...(watermark
          ? [img(emblemUrl, 240, 240, { position: "absolute", right: -28, bottom: -36, opacity: 0.08, objectFit: "contain" })]
          : []),
        ...cornerPins(),
        // Foreground content container
        h("div", { flex: 1, flexDirection: "column", position: "relative", boxSizing: "border-box" }, ...children),
        // Micro Obsidian v2.0 footer signature
        h(
          "div",
          {
            position: "relative",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 12,
            paddingTop: 10,
            borderTop: "1px solid rgba(255,255,255,.07)",
            fontSize: 13,
            color: "rgba(155,181,166,.78)",
            letterSpacing: 1.2,
          },
          h("div", { fontWeight: 700, color: "rgba(232,195,94,.85)" }, "JAGUAR SPK · MIDNIGHT ATELIER"),
          h("div", {}, "LIVE OPS · CARD v2.0"),
        ),
        ...shine,
      ),
    ),
  );
}

/** Executive Obsidian v2.0 header with sleek hairline divider, frosted LIVE status capsule & 3D emblem. */
function header(title: string, sub: string, badge?: string, p = 1, iconSrc = emblemUrl): N {
  const live = Boolean(badge && /LIVE|NEW|VAULT|โอนเก็บ|จ่าย|รับ|เสร็จสิ้น/i.test(badge));
  const pulse = ANIM.on ? 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(p * Math.PI * 2)) : 1;
  return h(
    "div",
    {
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: 14,
      marginBottom: 16,
      borderBottom: "1px solid rgba(232,195,94,.22)",
    },
    h(
      "div",
      { alignItems: "center" },
      img(logoUrl, 186, 82, { marginRight: 18, objectFit: "contain" }),
      h("div", { width: 1.5, height: 54, background: "linear-gradient(180deg, rgba(232,195,94,0), rgba(232,195,94,.6), rgba(232,195,94,0))", marginRight: 18 }),
      h(
        "div",
        { flexDirection: "column" },
        h("div", { fontSize: 13, fontWeight: 700, color: GOLD, letterSpacing: 2.4 }, "JAGUAR SPK · LIVE POS v2.0"),
        h("div", { fontSize: 38, fontWeight: 700, lineHeight: 1.08, color: "#FFFFFF" }, title),
        h("div", { fontSize: 17, color: TEXT_SUB, marginTop: 2 }, sub),
      ),
    ),
    h(
      "div",
      { alignItems: "center", flexShrink: 0 },
      badge
        ? h(
            "div",
            {
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: 99,
              border: `1.5px solid rgba(232,195,94,.65)`,
              color: GOLD_HI,
              fontSize: 18,
              fontWeight: 700,
              whiteSpace: "nowrap",
              background: "linear-gradient(180deg, rgba(20,38,28,.88), rgba(7,15,11,.94))",
              marginRight: 14,
            },
            live
              ? h("div", {
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  background: EM,
                  marginRight: 9,
                  opacity: pulse,
                })
              : h("div", {}),
            badge,
          )
        : h("div", {}),
      img(iconSrc, 66, 66, { objectFit: "contain" }),
    ),
  );
}

function pill(text: string, color: string, bg = "rgba(6,14,10,.82)"): N {
  return h(
    "div",
    {
      alignItems: "center",
      padding: "4px 13px",
      borderRadius: 99,
      fontSize: 16,
      fontWeight: 700,
      color,
      border: `1px solid ${color}`,
      background: bg,
    },
    h("div", { width: 7, height: 7, borderRadius: 4, background: color, marginRight: 7 }),
    text,
  );
}

/** Smoked-glass KPI tile v2.0 with subtle hairline rim and luminous top accent line. */
function kpiCard(label: string, subLabel: string, value: string, accent: string, mr = 16): N {
  return h(
    "div",
    {
      flex: 1,
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "16px 22px 18px 22px",
      borderRadius: 22,
      border: "1px solid rgba(255,255,255,.11)",
      background: "linear-gradient(165deg, rgba(13,30,21,.88) 0%, rgba(5,12,9,.94) 100%)",
      marginRight: mr,
      position: "relative",
      overflow: "hidden",
    },
    h("div", { position: "absolute", top: 0, left: 20, right: 20, height: 3, borderRadius: 3, background: accent }),
    h(
      "div",
      { justifyContent: "space-between", alignItems: "center" },
      h("div", { fontSize: 19, fontWeight: 700, color: "#EAF3EE" }, label),
      h(
        "div",
        {
          fontSize: 12,
          fontWeight: 700,
          color: accent,
          letterSpacing: 1.4,
          padding: "2px 9px",
          borderRadius: 99,
          background: "rgba(255,255,255,.06)",
        },
        subLabel,
      ),
    ),
    h("div", { fontSize: 54, fontWeight: 700, color: accent, lineHeight: 1.08, marginTop: 8 }, value),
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

/** Render build(p) for p in (0,1] into an animated high-clarity 960px GIF (256-color palette per frame). */
async function toGif(build: (p: number) => { tree: N; w: number; h: number }, outW = 960, frames = 10, hold = 4200): Promise<Gif> {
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
    const palette = quantize(px, 256);
    enc.writeFrame(applyPalette(px, palette), w, hh, { palette, delay: i === frames - 1 ? hold : 80 });
  });
  enc.finish();
  return { gif: Buffer.from(enc.bytes()), width: outW, height: pix[0]?.h ?? oh };
}

const thumbOf = (r: Pick<StockRow, "image">) => THUMB[(r.image.split("/").pop() ?? "").replace(/-cut$/, "").replace(/\.\w+$/, "")];
const nowTh = () =>
  new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " น.";

export function stockTag(r: StockRow): { text: string; color: string } {
  if (!r.tracked) return { text: "พร้อมขาย", color: GOLD };
  if (r.qty <= 0) return { text: "ของหมด", color: RED };
  if (r.qty <= r.low) return { text: "ใกล้หมด", color: ORANGE };
  return { text: "พร้อมส่ง", color: EM };
}

/* ---------------- 1. Stock / Menu Board (Octane 3D Showcase Grid) ---------------- */
function stockTree(rows: StockRow[], title: string, p: number) {
  const items = rows.slice(0, 15);
  const cols = items.length >= 13 ? 5 : 4;
  const nRows = Math.max(1, Math.ceil(items.length / cols));
  const W = 1280;
  const gap = cols === 5 ? 12 : 16;
  const cellW = Math.floor((W - 32 - 6 - 72 - gap * (cols - 1)) / cols);
  const cellH = cols === 5 ? 256 : 272;
  const imgS = cols === 5 ? 142 : 156;
  const H = 32 + 126 + 18 + nRows * cellH + (nRows - 1) * gap + 64;

  const cells = items.map((r, i) => {
    const tag = stockTag(r);
    const t = thumbOf(r);
    const isAlert = r.tracked && r.qty <= r.low;
    const borderCol = isAlert ? tag.color : "rgba(255,196,0,.45)";
    const priceTxt = r.price ? `฿${r.price}` : "";

    return h(
      "div",
      {
        width: cellW,
        height: cellH,
        boxSizing: "border-box",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: cols === 5 ? "10px 10px" : "12px 14px",
        borderRadius: 22,
        marginRight: (i % cols) === cols - 1 ? 0 : gap,
        border: `2px solid ${borderCol}`,
        background: isAlert
          ? "linear-gradient(170deg, rgba(58,24,12,.92) 0%, rgba(16,7,5,.96) 100%)"
          : "linear-gradient(170deg, rgba(15,40,26,.9) 0%, rgba(6,13,10,.96) 100%)",
        position: "relative",
        overflow: "hidden",
      },
      // Top price ribbon + stock pill
      h(
        "div",
        { justifyContent: "space-between", alignItems: "center", width: "100%" },
        priceTxt
          ? h(
              "div",
              {
                padding: "2px 10px",
                borderRadius: 10,
                background: "linear-gradient(135deg, #FFE382, #FFC400)",
                color: "#09120C",
                fontSize: cols === 5 ? 15 : 17,
                fontWeight: 700,
              },
              priceTxt,
            )
          : h("div", {}),
        pill(tag.text, tag.color),
      ),
      // Centered Octane 3D product render with subtle emerald stage glow
      h(
        "div",
        { alignItems: "center", justifyContent: "center", height: imgS + 4 },
        t
          ? img(t, imgS, imgS, { borderRadius: 20, border: "1.5px solid rgba(255,196,0,.28)" })
          : h("div", { width: imgS, height: imgS, borderRadius: 20, background: "rgba(255,255,255,.07)" }),
      ),
      // Bottom shortCode + name + live count (steady)
      h(
        "div",
        { flexDirection: "column", width: "100%", paddingTop: 4, borderTop: "1px solid rgba(255,255,255,.09)" },
        h(
          "div",
          { justifyContent: "space-between", alignItems: "center", width: "100%" },
          h(
            "div",
            { flexDirection: "column" },
            r.shortCode ? h("div", { fontSize: 11, fontWeight: 700, color: GOLD_HI, letterSpacing: 0.6, lineHeight: 1.1 }, r.shortCode) : h("div", {}),
            h("div", { fontSize: cols === 5 ? 16 : 19, fontWeight: 700, color: "#FFFFFF", lineHeight: 1.15 }, r.name.slice(0, cols === 5 ? 22 : 20)),
          ),
          r.tracked
            ? h("div", { fontSize: cols === 5 ? 22 : 26, fontWeight: 700, color: tag.color, lineHeight: 1 }, `${Math.round(r.qty)}`)
            : h("div", { fontSize: 15, fontWeight: 700, color: GOLD_HI }, "∞"),
        ),
      ),
    );
  });

  const grid: N[] = [];
  for (let i = 0; i < cells.length; i += cols) {
    grid.push(h("div", { marginBottom: i + cols < cells.length ? gap : 0 }, ...cells.slice(i, i + cols)));
  }
  const low = rows.filter((r) => r.tracked && r.qty <= r.low).length;
  return {
    tree: frame(
      W,
      H,
      [header(title, nowTh(), low ? `LIVE · ใกล้หมด ${low}` : "LIVE MENU", p, vipUrl), h("div", { flexDirection: "column" }, ...grid)],
      p,
      false,
    ),
    w: W,
    h: H,
  };
}
export async function stockCard(rows: StockRow[], title = "สต๊อกสินค้า"): Promise<Buffer> {
  const t = stockTree(rows, title, 1);
  return toPng(t.tree, t.w, t.h);
}
export const stockGif = (rows: StockRow[], title = "สต๊อกสินค้า") => toGif((p) => stockTree(rows, title, p), 960, 8, 2800);

/* ---------------- 2. Executive Summary & Animated Banner ---------------- */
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

export type BannerEntry = { kind: "income" | "expense"; amount: number; category: string; note: string | null; by: string };

function summaryTree(d: SummaryData, title: string, e: BannerEntry | null, p: number) {
  const W = 1280;
  const H = 720;
  // Numbers & bars stay 100% steady for instant readability; p drives LIVE pulse & gold shimmer in frame/header.
  const inc = Math.round(d.income);
  const exp = Math.round(d.expense);
  const net = inc - exp;
  const other = Math.max(0, d.income - d.cash);
  const payMax = Math.max(1, d.cash, other);
  const dmax = Math.max(1, ...d.days.map((x) => x.income));
  const dayName = (s: string) => ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"][new Date(s + "T12:00:00").getDay()];
  const isExp = e?.kind === "expense";

  const badgeText = e
    ? `LIVE · ${isExp ? "จ่าย" : "รับ"} ${isExp ? "-" : "+"}${bahtF(e.amount)}`
    : "LIVE VAULT";

  const bars = d.days.map((x, i) => {
    const isToday = i === d.days.length - 1;
    const bh = Math.max(8, Math.round((x.income / dmax) * 128));
    return h(
      "div",
      { flexDirection: "column", alignItems: "center", justifyContent: "flex-end", flex: 1, height: 175 },
      h("div", { fontSize: 14, fontWeight: 700, color: isToday ? GOLD_HI : TEXT_SUB, marginBottom: 4 }, x.income > 0 ? `${Math.round(x.income / 100) / 10}k` : ""),
      h("div", {
        width: 38,
        height: bh,
        borderRadius: 10,
        border: isToday ? `1.5px solid ${GOLD_HI}` : "1px solid rgba(52,224,143,.4)",
        background: isToday ? `linear-gradient(180deg, ${GOLD_HI}, ${GOLD} 55%, ${GOLD_LO})` : `linear-gradient(180deg, ${EM}, ${EM_LO})`,
      }),
      h("div", { fontSize: 17, fontWeight: isToday ? 700 : 400, color: isToday ? GOLD_HI : TEXT_SUB, marginTop: 6 }, dayName(x.date)),
    );
  });

  const topRows = (d.top.length ? d.top : [{ name: "รอออเดอร์แรกของวัน", qty: 0, amount: 0 }]).slice(0, 4).map((t, i) =>
    h(
      "div",
      {
        justifyContent: "space-between",
        alignItems: "center",
        padding: "8px 14px",
        borderRadius: 14,
        marginBottom: 8,
        background: "rgba(255,255,255,.045)",
        border: "1px solid rgba(255,255,255,.07)",
      },
      h(
        "div",
        { alignItems: "center" },
        h(
          "div",
          {
            width: 26,
            height: 26,
            borderRadius: 8,
            background: i === 0 && t.qty ? GOLD : "rgba(255,255,255,.1)",
            color: i === 0 && t.qty ? "#09120C" : TEXT_SUB,
            fontSize: 15,
            fontWeight: 700,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 10,
          },
          String(i + 1),
        ),
        h("div", { fontSize: 19, fontWeight: 700, color: t.qty ? "#FFFFFF" : TEXT_SUB }, `${t.name.slice(0, 18)}${t.qty ? ` ×${t.qty}` : ""}`),
      ),
      h("div", { fontSize: 20, fontWeight: 700, color: GOLD_HI }, t.amount ? bahtF(t.amount) : "—"),
    ),
  );

  return {
    tree: frame(
      W,
      H,
      [
        header(
          title,
          e ? `${e.category} · โดย ${e.by}${e.note ? ` (${e.note.slice(0, 20)})` : ""} · ${nowTh()}` : nowTh(),
          badgeText,
          p,
          emblemUrl,
        ),
        // 3 luxury beveled KPI cards (rock-steady numbers)
        h(
          "div",
          { marginBottom: 18 },
          kpiCard("รายรับวันนี้", "INCOME", bahtF(inc), EM, 16),
          kpiCard("รายจ่ายวันนี้", "EXPENSE", bahtF(exp), ORANGE, 16),
          kpiCard("กำไร / คงเหลือสุทธิ", "NET VAULT", bahtF(net), net >= 0 ? GOLD : RED, 0),
        ),
        // Bottom 3-column Bento analytics
        h(
          "div",
          { flex: 1 },
          // Col 1: Best sellers
          h(
            "div",
            {
              flex: 1.15,
              flexDirection: "column",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
              marginRight: 16,
            },
            h(
              "div",
              { justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
              h("div", { fontSize: 20, fontWeight: 700, color: GOLD_HI }, "ขายดีวันนี้ · TOP ITEMS"),
              pill(`ออเดอร์ ${d.orders}`, GOLD),
            ),
            ...topRows,
          ),
          // Col 2: Payment split + status pills
          h(
            "div",
            {
              flex: 0.95,
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
              marginRight: 16,
            },
            h(
              "div",
              { flexDirection: "column" },
              h("div", { fontSize: 20, fontWeight: 700, color: GOLD_HI, marginBottom: 12 }, "ช่องทางรับเงิน · CHANNELS"),
              ...[
                ["เงินสดหน้าร้าน", d.cash, EM],
                ["โอน / สลิป QR", other, GOLD],
              ].map(([l, v, c]) =>
                h(
                  "div",
                  { flexDirection: "column", marginBottom: 14 },
                  h(
                    "div",
                    { justifyContent: "space-between", fontSize: 18, marginBottom: 6 },
                    h("div", { color: "#E7F2EB" }, String(l)),
                    h("div", { fontWeight: 700, color: String(c) }, bahtF(Number(v))),
                  ),
                  h(
                    "div",
                    { height: 12, borderRadius: 8, background: "rgba(255,255,255,.09)", overflow: "hidden" },
                    h("div", {
                      height: 12,
                      borderRadius: 8,
                      width: Math.max(8, Math.round((Number(v) / payMax) * 280)),
                      background: String(c) === EM ? `linear-gradient(90deg, ${EM_LO}, ${EM})` : `linear-gradient(90deg, ${GOLD_LO}, ${GOLD_HI})`,
                    }),
                  ),
                ),
              ),
            ),
            h(
              "div",
              { alignItems: "center" },
              pill(`ค้างส่ง ${d.pending}`, d.pending ? ORANGE : EM),
              h("div", { width: 10 }),
              pill(`สลิปยืนยัน ${d.slips}`, EM),
            ),
          ),
          // Col 3: 7-day trend chart
          h(
            "div",
            {
              flex: 1.05,
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
            },
            h("div", { fontSize: 20, fontWeight: 700, color: GOLD_HI }, "แนวโน้ม 7 วัน · 7-DAY TREND"),
            h("div", { alignItems: "flex-end", justifyContent: "space-between" }, ...bars),
          ),
        ),
      ],
      p,
      true,
    ),
    w: W,
    h: H,
  };
}

export async function summaryCard(d: SummaryData, title = "สรุปยอดวันนี้"): Promise<Buffer> {
  const t = summaryTree(d, title, null, 1);
  return toPng(t.tree, t.w, t.h);
}

/** LIVE ambient summary card GIF (blinking emerald LIVE dot + subtle gold shimmer; all numbers stay steady). */
export const summaryGif = (d: SummaryData, entry: BannerEntry | null): Promise<Gif> =>
  toGif((p) => summaryTree(d, "สรุปยอดวันนี้", entry, p), 960, 8, 2800);

/* ---------------- 3. New Order Ticket (3D Rider Edition) ---------------- */
type OrderIn = { code: string; total: number; area: string | null; items: { name: string; qty: number; image?: string }[] };
function orderTree(o: OrderIn, p: number) {
  const W = 1280;
  const shown = o.items.slice(0, 5);
  const H = Math.max(540, 32 + 126 + 20 + shown.length * 92 + 150);
  const rows = shown.map((i) => {
    const t = i.image ? THUMB[(i.image.split("/").pop() ?? "").replace(/-cut$/, "").replace(/\.\w+$/, "")] : undefined;
    return h(
      "div",
      {
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 22px",
        borderRadius: 20,
        marginBottom: 10,
        background: "linear-gradient(90deg, rgba(16,42,27,.85), rgba(6,14,10,.9))",
        border: "1.5px solid rgba(255,196,0,.35)",
      },
      h(
        "div",
        { alignItems: "center" },
        t
          ? img(t, 68, 68, { marginRight: 18, borderRadius: 14, border: "1px solid rgba(255,255,255,.15)" })
          : h("div", { width: 68, height: 68, marginRight: 18, borderRadius: 14, background: "rgba(255,255,255,.08)" }),
        h("div", { fontSize: 30, fontWeight: 700 }, i.name.slice(0, 28)),
      ),
      h(
        "div",
        {
          padding: "6px 18px",
          borderRadius: 14,
          background: "rgba(255,196,0,.15)",
          border: `1.5px solid ${GOLD}`,
          fontSize: 34,
          fontWeight: 700,
          color: GOLD_HI,
        },
        `×${i.qty}`,
      ),
    );
  });

  return {
    tree: frame(
      W,
      H,
      [
        header(`ออเดอร์ใหม่ ${o.code}`, nowTh(), "LIVE · NEW", p, riderUrl),
        h("div", { flexDirection: "column" }, ...rows),
        h(
          "div",
          {
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 12,
            padding: "14px 24px",
            borderRadius: 22,
            background: "rgba(255,196,0,.1)",
            border: `1.5px solid ${GOLD}`,
          },
          h("div", { fontSize: 26, fontWeight: 700, color: "#E7F2EB" }, o.area ? `จัดส่ง: ${o.area.slice(0, 42)}` : "รับหน้าร้าน · ซอยบุญศิริ 6"),
          h("div", { alignItems: "baseline" }, h("div", { fontSize: 22, color: GOLD_HI, marginRight: 12 }, "ยอดสุทธิ"), h("div", { fontSize: 60, fontWeight: 700, color: GOLD_HI, lineHeight: 1 }, bahtF(o.total))),
        ),
      ],
      p,
      true,
    ),
    w: W,
    h: H,
  };
}
export async function orderCard(o: OrderIn): Promise<Buffer> {
  const t = orderTree(o, 1);
  return toPng(t.tree, t.w, t.h);
}
export const orderGif = (o: OrderIn) => toGif((p) => orderTree(o, p), 960, 8, 2800);

/* ---------------- 4. Entry Confirmation Voucher (Gold Ticket Style) ---------------- */
type EntryIn = { kind: "income" | "expense"; amount: number; category: string; note: string | null; by: string };
function entryTree(e: EntryIn, today: { income: number; expense: number }, p: number) {
  const W = 1280;
  const H = 540;
  const isExp = e.kind === "expense";
  const accent = isExp ? ORANGE : EM;
  const net = today.income - today.expense;

  return {
    tree: frame(
      W,
      H,
      [
        header(isExp ? "บันทึกรายจ่ายสำเร็จ" : "บันทึกรายรับสำเร็จ", nowTh(), isExp ? "LIVE · EXPENSE" : "LIVE · INCOME", p, rewardUrl),
        h(
          "div",
          { flex: 1, alignItems: "stretch", justifyContent: "space-between" },
          // Left hero voucher panel
          h(
            "div",
            {
              flex: 1.35,
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "22px 28px",
              borderRadius: 26,
              border: `2px solid ${accent}`,
              background: "linear-gradient(155deg, rgba(16,40,26,.85), rgba(5,11,9,.94))",
              marginRight: 20,
            },
            h("div", { justifyContent: "space-between", alignItems: "center" }, pill(e.category, accent), h("div", { fontSize: 20, color: TEXT_SUB }, `บันทึกโดย ${e.by}`)),
            h("div", { fontSize: 104, fontWeight: 700, color: accent, lineHeight: 1.05 }, `${isExp ? "-" : "+"}${bahtF(e.amount)}`),
            h("div", { fontSize: 23, color: "#E7F2EB" }, e.note ? `หมายเหตุ: ${e.note.slice(0, 44)}` : "บันทึกลงสมุดบัญชีร้านเรียบร้อยแล้ว"),
          ),
          // Right live day balance stack
          h(
            "div",
            { flex: 0.9, flexDirection: "column", justifyContent: "space-between" },
            kpiCard("รายรับวันนี้", "TODAY IN", bahtF(today.income), EM, 0),
            h("div", { height: 12 }),
            kpiCard("คงเหลือสุทธิวันนี้", "NET TODAY", bahtF(net), net >= 0 ? GOLD : RED, 0),
          ),
        ),
      ],
      p,
      true,
    ),
    w: W,
    h: H,
  };
}
export async function entryCard(e: EntryIn, today: { income: number; expense: number }): Promise<Buffer> {
  const t = entryTree(e, today, 1);
  return toPng(t.tree, t.w, t.h);
}
export const entryGif = (e: EntryIn, today: { income: number; expense: number }) => toGif((p) => entryTree(e, today, p), 960, 8, 2800);

/* ---------------- 5. Profit Vault & Sweep Card (3D Safe Edition) ---------------- */
export type VaultCardData = {
  netProfit: number;
  sweptTotal: number;
  unsweptAvailable: number;
  sweptToday: number;
  channels: { bank: number; cash_safe: number; promptpay: number };
  recent: { amount: number; destination: string; channel: string; by: string | null }[];
  days: { date: string; netProfit: number; swept: number }[];
};

export type SweepBadge = { amount: number; destination: string; by: string };

function vaultTree(v: VaultCardData, justSwept: SweepBadge | null, p: number) {
  const W = 1280;
  const H = 720;
  const net = Math.round(v.netProfit);
  const swept = Math.round(v.sweptTotal);
  const avail = Math.round(v.unsweptAvailable);
  const chMax = Math.max(1, v.channels.bank, v.channels.cash_safe, v.channels.promptpay);
  const dmax = Math.max(1, ...v.days.map((d) => Math.max(Math.abs(d.netProfit), d.swept)));
  const dayName = (s: string) => ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"][new Date(s + "T12:00:00").getDay()];

  const badge = justSwept ? `LIVE · โอนเก็บ +${bahtF(justSwept.amount)}` : "LIVE · PROFIT VAULT";
  const sub = justSwept ? `${justSwept.destination} · โดย ${justSwept.by} · ${nowTh()}` : nowTh();

  const recentRows = (v.recent.length ? v.recent : [{ amount: 0, destination: "ยังไม่มีรายการโอนเก็บ", channel: "bank", by: null }])
    .slice(0, 4)
    .map((r) =>
      h(
        "div",
        {
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 14px",
          borderRadius: 14,
          marginBottom: 8,
          background: "rgba(255,255,255,.045)",
          border: "1px solid rgba(255,196,0,.16)",
        },
        h(
          "div",
          { flexDirection: "column" },
          h("div", { fontSize: 18, fontWeight: 700, color: r.amount ? "#FFFFFF" : TEXT_SUB }, r.destination.slice(0, 22)),
          r.by ? h("div", { fontSize: 13, color: TEXT_SUB }, `โดย ${r.by}`) : h("div", {}),
        ),
        h("div", { fontSize: 21, fontWeight: 700, color: GOLD_HI }, r.amount ? bahtF(r.amount) : "—"),
      ),
    );

  const bars = v.days.map((x, i) => {
    const isToday = i === v.days.length - 1;
    const hProf = Math.max(6, Math.round((Math.max(0, x.netProfit) / dmax) * 124));
    const hSwept = Math.max(6, Math.round((x.swept / dmax) * 124));
    return h(
      "div",
      { flexDirection: "column", alignItems: "center", justifyContent: "flex-end", flex: 1, height: 170 },
      h(
        "div",
        { alignItems: "flex-end", justifyContent: "center" },
        h("div", { width: 16, height: hProf, borderRadius: 6, background: `linear-gradient(180deg, ${EM}, ${EM_LO})`, marginRight: 4 }),
        h("div", { width: 16, height: hSwept, borderRadius: 6, background: `linear-gradient(180deg, ${GOLD_HI}, ${GOLD_LO})` }),
      ),
      h("div", { fontSize: 16, fontWeight: isToday ? 700 : 400, color: isToday ? GOLD_HI : TEXT_SUB, marginTop: 6 }, dayName(x.date)),
    );
  });

  return {
    tree: frame(
      W,
      H,
      [
        header("เซฟเก็บกำไรร้าน", sub, badge, p, vaultUrl),
        h(
          "div",
          { marginBottom: 18 },
          kpiCard("กำไรสุทธิสะสม", "NET PROFIT", bahtF(net), EM, 16),
          kpiCard("โอนเก็บเข้าเซฟแล้ว", "SAVED IN VAULT", bahtF(swept), GOLD, 16),
          kpiCard("กำไรรอตัดโอนเก็บ", "AVAILABLE TO SWEEP", bahtF(avail), avail >= 0 ? "#5CE1E6" : ORANGE, 0),
        ),
        h(
          "div",
          { flex: 1 },
          // Col 1: Recent sweeps
          h(
            "div",
            {
              flex: 1.15,
              flexDirection: "column",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
              marginRight: 16,
            },
            h(
              "div",
              { justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
              h("div", { fontSize: 19, fontWeight: 700, color: GOLD_HI }, "รายการโอนเก็บล่าสุด"),
              pill(`วันนี้ ${bahtF(v.sweptToday)}`, GOLD),
            ),
            ...recentRows,
          ),
          // Col 2: Channel breakdown
          h(
            "div",
            {
              flex: 0.95,
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
              marginRight: 16,
            },
            h(
              "div",
              { flexDirection: "column" },
              h("div", { fontSize: 20, fontWeight: 700, color: GOLD_HI, marginBottom: 10 }, "แยกตามช่องทางเก็บ"),
              ...[
                ["บัญชีธนาคาร", v.channels.bank, GOLD],
                ["เซฟเงินสดเจ้าของ", v.channels.cash_safe, EM],
                ["พร้อมเพย์ส่วนตัว", v.channels.promptpay, "#5CE1E6"],
              ].map(([l, val, c]) =>
                h(
                  "div",
                  { flexDirection: "column", marginBottom: 10 },
                  h(
                    "div",
                    { justifyContent: "space-between", fontSize: 17, marginBottom: 4 },
                    h("div", { color: "#E7F2EB" }, String(l)),
                    h("div", { fontWeight: 700, color: String(c) }, bahtF(Number(val))),
                  ),
                  h(
                    "div",
                    { height: 10, borderRadius: 6, background: "rgba(255,255,255,.09)", overflow: "hidden" },
                    h("div", {
                      height: 10,
                      borderRadius: 6,
                      width: Math.max(6, Math.round((Number(val) / chMax) * 280)),
                      background: String(c),
                    }),
                  ),
                ),
              ),
            ),
          ),
          // Col 3: 7-day Profit vs Swept
          h(
            "div",
            {
              flex: 1.05,
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px 20px",
              borderRadius: 24,
              border: "1.5px solid rgba(255,196,0,.28)",
              background: "rgba(6,14,10,.78)",
            },
            h(
              "div",
              { justifyContent: "space-between", alignItems: "center" },
              h("div", { fontSize: 19, fontWeight: 700, color: GOLD_HI }, "กำไร vs โอนเก็บ 7 วัน"),
              h(
                "div",
                { alignItems: "center" },
                h("div", { width: 10, height: 10, borderRadius: 3, background: EM, marginRight: 5 }),
                h("div", { fontSize: 13, color: TEXT_SUB, marginRight: 10 }, "กำไร"),
                h("div", { width: 10, height: 10, borderRadius: 3, background: GOLD, marginRight: 5 }),
                h("div", { fontSize: 13, color: TEXT_SUB }, "เก็บ"),
              ),
            ),
            h("div", { alignItems: "flex-end", justifyContent: "space-between" }, ...bars),
          ),
        ),
      ],
      p,
      true,
    ),
    w: W,
    h: H,
  };
}

export async function vaultCard(v: VaultCardData, justSwept: SweepBadge | null = null): Promise<Buffer> {
  const t = vaultTree(v, justSwept, 1);
  return toPng(t.tree, t.w, t.h);
}
export const vaultGif = (v: VaultCardData, justSwept: SweepBadge | null = null): Promise<Gif> =>
  toGif((p) => vaultTree(v, justSwept, p), 960, 8, 2800);

/* ---------------- 6. Completed Sale Receipt Card (ยืนยันขาย/สลิป เสร็จสิ้น) ---------------- */
function resolveThumbKey(image?: string): string | undefined {
  if (!image) return undefined;
  const key = (image.split("/").pop() ?? "").replace(/-cut$/, "").replace(/\.\w+$/, "");
  return THUMB[key];
}

function receiptMetaTile(label: string, value: string, valueColor = "#FFFFFF", mr = 0): N {
  return h(
    "div",
    {
      flex: 1,
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "13px 18px",
      borderRadius: 18,
      border: "1px solid rgba(255,255,255,.10)",
      background: "linear-gradient(160deg, rgba(13,28,20,.88), rgba(5,11,8,.94))",
      marginRight: mr,
    },
    h("div", { fontSize: 15, fontWeight: 700, color: TEXT_SUB, letterSpacing: 0.4 }, label),
    h("div", { fontSize: 25, fontWeight: 700, color: valueColor, lineHeight: 1.18, marginTop: 4 }, value.slice(0, 30)),
  );
}

function saleReceiptTree(d: SaleReceiptData, p: number) {
  const W = 1280;
  const H = 680;
  const thumb = resolveThumbKey(d.productImage) ?? THUMB["kratom-red"] ?? rewardUrl;
  const isCash = Boolean(d.methodLabel && /สด|cash/i.test(d.methodLabel));
  const channelColor = isCash ? GOLD_HI : EM;

  return {
    tree: frame(
      W,
      H,
      [
        header(`ออเดอร์ ${d.orderCode}`, `${d.methodLabel ?? "ยืนยันรายการขาย"} · ${d.dateText}`, "LIVE · เสร็จสิ้น", p, rewardUrl),
        h(
          "div",
          { flex: 1, alignItems: "stretch", justifyContent: "space-between" },
          // Left: Dark-Studio Product Pedestal v2.0
          h(
            "div",
            {
              flex: 0.88,
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 22px",
              borderRadius: 24,
              border: `1.5px solid rgba(232,195,94,.42)`,
              background:
                "radial-gradient(circle at 50% 42%, rgba(46,232,138,.18) 0%, rgba(7,16,12,.92) 62%, rgba(4,9,7,.98) 100%)",
              marginRight: 18,
              position: "relative",
              overflow: "hidden",
            },
            h(
              "div",
              { width: "100%", justifyContent: "space-between", alignItems: "center" },
              pill("เสร็จสิ้น", EM, "rgba(5,110,59,.35)"),
              h("div", { fontSize: 13, fontWeight: 700, color: GOLD_HI, letterSpacing: 1.4 }, "VERIFIED ORDER"),
            ),
            h(
              "div",
              {
                padding: 5,
                borderRadius: 24,
                border: `1.5px solid rgba(255,241,184,.65)`,
                background: "rgba(3,8,6,.6)",
              },
              img(thumb, 198, 198, { borderRadius: 19, objectFit: "cover" }),
            ),
            h(
              "div",
              { flexDirection: "column", alignItems: "center", width: "100%" },
              h("div", { fontSize: 13, fontWeight: 700, color: GOLD, letterSpacing: 1.6 }, "รายการสินค้า"),
              h("div", { fontSize: 24, fontWeight: 700, color: "#FFFFFF", textAlign: "center", lineHeight: 1.2, marginTop: 2 }, d.productSummary.slice(0, 38)),
            ),
          ),
          // Right: Hero Income + 2x2 Smoked-Glass Meta Grid
          h(
            "div",
            { flex: 1.32, flexDirection: "column", justifyContent: "space-between" },
            h(
              "div",
              {
                flexDirection: "column",
                justifyContent: "space-between",
                padding: "16px 24px",
                borderRadius: 22,
                border: `1.5px solid rgba(46,232,138,.55)`,
                background:
                  "linear-gradient(145deg, rgba(9,46,28,.92) 0%, rgba(5,14,10,.96) 100%)",
                marginBottom: 12,
                position: "relative",
                overflow: "hidden",
              },
              h("div", { position: "absolute", top: 0, left: 22, right: 22, height: 3, borderRadius: 3, background: EM }),
              h(
                "div",
                { justifyContent: "space-between", alignItems: "center" },
                h("div", { fontSize: 18, fontWeight: 700, color: "#E7F2EB" }, "รายรับจากรายการนี้"),
                pill(d.methodLabel ?? "COMPLETED", channelColor, "rgba(0,0,0,.4)"),
              ),
              h(
                "div",
                { justifyContent: "space-between", alignItems: "baseline", marginTop: 4 },
                h("div", { fontSize: 68, fontWeight: 700, color: EM, lineHeight: 1.04 }, `+${bahtF(d.incomeAmount)}`),
                h("div", { fontSize: 21, fontWeight: 700, color: GOLD_HI }, d.productName.slice(0, 24)),
              ),
            ),
            h(
              "div",
              { flex: 1, marginBottom: 12 },
              receiptMetaTile("ทำรายการโดย", d.staffName, GOLD_HI, 12),
              receiptMetaTile("วันที่ / เวลา", d.dateText, "#FFFFFF", 0),
            ),
            h(
              "div",
              { flex: 1 },
              receiptMetaTile("คงเหลือในร้าน", d.remainingText, EM, 12),
              receiptMetaTile("ขายแล้ววันนี้", d.soldTodayText, GOLD_HI, 0),
            ),
          ),
        ),
      ],
      p,
      false,
    ),
    w: W,
    h: H,
  };
}

export async function saleReceiptCard(d: SaleReceiptData): Promise<Buffer> {
  const t = saleReceiptTree(d, 1);
  return toPng(t.tree, t.w, t.h);
}

export const saleReceiptGif = (d: SaleReceiptData): Promise<Gif> =>
  toGif((p) => saleReceiptTree(d, p), 960, 8, 2800);

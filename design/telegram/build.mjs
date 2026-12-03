// Renders the JAGUAR SPK Telegram design kit → public/brand/telegram/*.png
// Run: node design/telegram/build.mjs   (uses system Chrome)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "../../node_modules/playwright/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../public/brand/telegram");
fs.mkdirSync(out, { recursive: true });
const icons = JSON.parse(fs.readFileSync(path.join(here, "src/icons.json"), "utf8"));
const ic = (k) => icons[k];

const css = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Kanit:wght@500;600;700;800&display=swap');
:root{--gold:#FFC400;--gold2:#f6e08a;--gold3:#b98a2c;--em:#00A651;--em2:#3fd68a;--dark:#050816;--forest:#0D1F10;--white:#fff;--muted:#9fb3a6;--warn:#ff9d2e;--red:#ff6b6b}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000;font-family:'IBM Plex Sans Thai',sans-serif;color:#fff}
.disp{font-family:'Kanit',sans-serif}
.abs{position:absolute}
.card{position:relative;overflow:hidden;width:1280px;height:720px;
  background:radial-gradient(900px 500px at 85% -10%,rgba(0,166,81,.45),transparent 60%),radial-gradient(700px 400px at -5% 110%,rgba(255,196,0,.14),transparent 60%),linear-gradient(160deg,#0D1F10,#050816 70%);}
.card::before{content:"";position:absolute;inset:16px;border-radius:34px;border:3px solid transparent;
  background:linear-gradient(135deg,var(--gold2),var(--gold3) 45%,var(--gold2)) border-box;
  -webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}
.card::after{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}
.pad{position:absolute;inset:56px 64px}
.head{display:flex;align-items:center;justify-content:space-between}
.logo{height:84px}
.pill{display:inline-flex;align-items:center;gap:10px;padding:10px 22px;border-radius:999px;font-weight:600;font-size:24px;background:rgba(255,196,0,.12);box-shadow:inset 0 0 0 2px rgba(255,196,0,.55);color:var(--gold)}
.pill.live::before{content:"";width:12px;height:12px;border-radius:50%;background:var(--em2);box-shadow:0 0 12px var(--em2)}
h1{font-family:'Kanit';font-weight:700;font-size:54px;line-height:1.1}
.sub{color:var(--muted);font-size:24px}
.kpi{border-radius:26px;padding:22px 26px;background:linear-gradient(180deg,#0f2a1c,#06110b);box-shadow:inset 0 0 0 2px rgba(255,196,0,.5)}
.kpi span{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:24px}
.kpi svg{width:28px;height:28px}
.kpi b{display:block;font-family:'Kanit';font-size:72px;line-height:1.05;margin-top:6px}
.in b{color:var(--em2)}.out b{color:#ffb27a}.net b{color:var(--gold)}
.row{display:flex;gap:20px}
.bars{display:flex;align-items:flex-end;gap:14px;height:150px}
.bars div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:8px;height:100%;font-size:18px;color:var(--muted)}
.bars i{display:block;width:100%;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,var(--em2),#00803c)}
.bars i.t{background:linear-gradient(180deg,var(--gold),var(--gold3))}
.chip{display:inline-flex;align-items:center;gap:10px;padding:10px 20px;border-radius:16px;font-size:24px;font-weight:600;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14)}
.chip svg{width:26px;height:26px;color:var(--gold)}
.item{display:grid;grid-template-columns:70px 1fr 150px 120px;align-items:center;gap:20px;padding:14px 22px;border-radius:22px;background:linear-gradient(180deg,#0f2a1c,#06110b);box-shadow:inset 0 0 0 2px rgba(255,196,0,.35)}
.item .ico{width:62px;height:62px;border-radius:18px;display:grid;place-items:center;background:rgba(63,214,138,.14);color:var(--em2)}
.item .ico svg{width:34px;height:34px}
.item .nm{font-family:'Kanit';font-size:32px;font-weight:600;line-height:1.1}
.item .id{font-size:20px;color:var(--gold)}
.meter{height:12px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
.meter i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--em2),var(--gold))}
.q{font-family:'Kanit';font-size:50px;font-weight:700;text-align:right;line-height:1}
.q small{display:block;font-size:18px;font-weight:500;color:var(--muted)}
.item.low{background:linear-gradient(180deg,#2a1d0a,#110a04);box-shadow:inset 0 0 0 2px rgba(255,157,46,.7)}
.item.low .ico{background:rgba(255,157,46,.18);color:var(--warn)}.item.low .meter i{background:linear-gradient(90deg,var(--warn),#ffd27a)}.item.low .q{color:var(--warn)}
.item.out{background:linear-gradient(180deg,#2a0f0f,#110505);box-shadow:inset 0 0 0 2px rgba(255,107,107,.7)}
.item.out .ico{background:rgba(255,107,107,.18);color:var(--red)}.item.out .meter i{background:var(--red)}.item.out .q{color:var(--red)}
.item.ok .q{color:var(--em2)}
.tag{display:inline-block;padding:4px 14px;border-radius:99px;font-size:20px;font-weight:600}
.tag.ok{background:rgba(63,214,138,.16);color:var(--em2)}.tag.low{background:rgba(255,157,46,.18);color:var(--warn)}.tag.out{background:rgba(255,107,107,.18);color:var(--red)}
/* order steps */
.steps{display:flex;align-items:center;gap:0}
.step{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:22px;color:var(--muted);width:170px}
.step .dot{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;background:#0f2a1c;box-shadow:inset 0 0 0 3px rgba(255,255,255,.18)}
.step .dot svg{width:30px;height:30px}
.step.on{color:#fff}.step.on .dot{background:linear-gradient(180deg,#18d46a,#00803c);box-shadow:inset 0 0 0 3px var(--gold)}
.bar{flex:1;height:5px;background:rgba(255,255,255,.14);border-radius:4px;margin-bottom:34px}.bar.on{background:var(--gold)}
.ol{display:flex;justify-content:space-between;font-size:30px;padding:12px 0;border-bottom:1.5px dashed rgba(255,255,255,.16)}
/* tiles */
.tile{position:relative;width:512px;height:512px;display:grid;place-items:center}
.tile .face{width:448px;height:448px;border-radius:112px;display:grid;place-items:center;border:8px solid transparent;
 background:radial-gradient(120% 90% at 50% 0%,rgba(0,166,81,.55),transparent 62%) padding-box,linear-gradient(180deg,#0f2a1c,#050816) padding-box,linear-gradient(135deg,var(--gold2),var(--gold3) 50%,var(--gold2)) border-box;
 box-shadow:0 18px 40px rgba(0,0,0,.55),inset 0 4px 0 rgba(255,255,255,.18)}
.tile svg{width:240px;height:240px;color:var(--gold);filter:drop-shadow(0 6px 0 rgba(0,0,0,.45))}
.tile.em svg{color:var(--em2)}.tile.warn svg{color:var(--warn)}
.btn{width:640px;height:128px;border-radius:64px;display:flex;align-items:center;justify-content:center;gap:22px;font-family:'Kanit';font-weight:700;font-size:48px;border:6px solid transparent;color:#fff}
.btn svg{width:56px;height:56px}
.btn.p{background:linear-gradient(180deg,#22e07a,#00803c) padding-box,linear-gradient(135deg,var(--gold2),var(--gold3),var(--gold2)) border-box;box-shadow:inset 0 5px 0 rgba(255,255,255,.45),0 10px 22px rgba(0,0,0,.5);text-shadow:0 3px 0 rgba(0,0,0,.4)}
.btn.g{background:linear-gradient(180deg,#ffd84d,#c98f00) padding-box,linear-gradient(135deg,#fff3b0,#b98a2c,#fff3b0) border-box;color:#2a1b00;box-shadow:inset 0 5px 0 rgba(255,255,255,.55),0 10px 22px rgba(0,0,0,.5)}
.btn.d{background:linear-gradient(180deg,#14201a,#050816) padding-box,linear-gradient(135deg,var(--gold2),var(--gold3),var(--gold2)) border-box;color:var(--gold);box-shadow:0 10px 22px rgba(0,0,0,.5)}
.btn.w{background:linear-gradient(180deg,#e8864a,#9a4416) padding-box,linear-gradient(135deg,#ffd27a,#b9722c,#ffd27a) border-box;box-shadow:inset 0 5px 0 rgba(255,255,255,.35),0 10px 22px rgba(0,0,0,.5)}
`;

const svg = (k) => ic(k);
const bars = (vals, todayIdx) => {
  const m = Math.max(...vals);
  const d = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
  return `<div class="bars">${vals.map((v, i) => `<div><i class="${i === todayIdx ? "t" : ""}" style="height:${Math.round((v / m) * 100)}%"></i>${d[i]}</div>`).join("")}</div>`;
};

const items = {};

items["profile-640"] = { w: 640, h: 640, html: `
<div style="width:640px;height:640px;border-radius:50%;position:relative;overflow:hidden;
 background:radial-gradient(70% 60% at 50% 30%,rgba(0,166,81,.75),transparent 70%),linear-gradient(180deg,#0D1F10,#050816);
 border:14px solid transparent;background-clip:padding-box;">
 <div class="abs" style="inset:0;border-radius:50%;border:14px solid transparent;background:linear-gradient(135deg,#fff3b0,#b98a2c 50%,#fff3b0) border-box;-webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude"></div>
 <img src="src/logo.png" class="abs" style="left:60px;top:196px;width:520px;filter:drop-shadow(0 10px 0 rgba(0,0,0,.45))">
 <div class="abs disp" style="left:0;right:0;bottom:82px;text-align:center;font-size:36px;font-weight:700;letter-spacing:.32em;color:var(--gold)">OPS BOT</div>
</div>`, transparent: true };

items["banner-1280x640"] = { w: 1280, h: 640, html: `
<div class="card" style="height:640px">
 <img src="src/mascot.png" class="abs" style="right:60px;bottom:40px;height:420px;border-radius:40px;box-shadow:0 0 0 4px rgba(255,196,0,.6),0 20px 50px rgba(0,0,0,.6)">
 <div class="pad">
  <img src="src/logo.png" style="height:170px;filter:drop-shadow(0 8px 0 rgba(0,0,0,.45))">
  <h1 style="margin-top:34px;font-size:64px">ศูนย์ควบคุมร้าน<br><span style="color:var(--gold)">สต๊อก · ยอด · ออเดอร์</span></h1>
  <p class="sub" style="margin-top:14px;font-size:28px">พิมพ์ /login ตามด้วย PIN พนักงาน เพื่อเริ่มใช้งาน</p>
  <div class="row" style="margin-top:34px"><span class="chip">${svg("stock")}สต๊อก</span><span class="chip">${svg("order")}ออเดอร์</span><span class="chip">${svg("money")}บัญชี</span><span class="chip">${svg("slip")}สลิป</span></div>
 </div></div>` };

items["card-daily-summary"] = { w: 1280, h: 720, html: `
<div class="card"><div class="pad">
 <div class="head"><div><h1>สรุปยอดประจำวัน</h1><p class="sub">พฤหัสบดี 3 ธ.ค. 2569 · 21:00 น.</p></div><span class="pill live">LIVE</span></div>
 <div class="row" style="margin-top:28px">
  <div class="kpi in" style="flex:1"><span>${svg("income")}รายรับ</span><b>฿8,450</b></div>
  <div class="kpi out" style="flex:1"><span>${svg("expense")}รายจ่าย</span><b>฿2,100</b></div>
  <div class="kpi net" style="flex:1"><span>${svg("chart")}คงเหลือสุทธิ</span><b>฿6,350</b></div>
 </div>
 <div class="row" style="margin-top:26px;align-items:flex-end;justify-content:space-between">
  <div style="width:560px">${bars([5200, 6100, 4800, 7300, 6900, 9100, 8450], 6)}</div>
  <div style="display:grid;gap:12px;justify-items:end"><span class="chip">${svg("order")}ออเดอร์ 42</span><span class="chip">${svg("delivery")}ค้างส่ง 2</span><span class="chip">${svg("slip")}สลิป 11 ใบ</span></div>
 </div>
</div></div>` };

const row = (cls, ico, nm, id, q, pct, tag, tagTxt) => `<div class="item ${cls}"><div class="ico">${svg(ico)}</div><div><div class="nm">${nm}</div><div class="id">${id}</div><div class="meter" style="margin-top:8px"><i style="width:${pct}%"></i></div></div><div><span class="tag ${tag}">${tagTxt}</span></div><div class="q">${q}<small>คงเหลือ</small></div></div>`;

items["card-stock-board"] = { w: 1280, h: 720, html: `
<div class="card"><div class="pad">
 <div class="head"><div><h1>กระดานสต๊อก</h1><p class="sub">อัปเดตสด · ติดตาม 6 รายการ</p></div><span class="pill">${svg("stock").replace("<svg", '<svg style="width:28px;height:28px"')} 6 รายการ</span></div>
 <div style="display:grid;gap:12px;margin-top:22px;grid-template-columns:1fr 1fr">
  ${row("ok", "stock", "สูตรแดง 1L", "red", 48, 88, "ok", "พร้อมส่ง")}
  ${row("ok", "stock", "สูตรเงิน 1L", "silver", 36, 70, "ok", "พร้อมส่ง")}
  ${row("low", "low", "สูตรไก่ 1L", "kai", 4, 14, "low", "ใกล้หมด")}
  ${row("ok", "stock", "คิง 1G", "king", 62, 92, "ok", "พร้อมส่ง")}
  ${row("low", "low", "ซุปเปอร์บูฟ 3G", "superboof", 3, 10, "low", "ใกล้หมด")}
  ${row("out", "low", "ไมอามี่ 1G", "miami", 0, 0, "out", "หมด")}
 </div>
</div></div>` };

items["card-low-stock"] = { w: 1280, h: 720, html: `
<div class="card" style="background:radial-gradient(900px 500px at 85% -10%,rgba(255,157,46,.4),transparent 60%),linear-gradient(160deg,#2a1d0a,#050816 72%)"><div class="pad">
 <div class="head"><div><h1 style="color:var(--warn)">สต๊อกใกล้หมด</h1><p class="sub">ควรสั่งของเพิ่มก่อนปิดร้าน</p></div><span class="pill" style="color:var(--warn);box-shadow:inset 0 0 0 2px rgba(255,157,46,.7);background:rgba(255,157,46,.12)">${svg("low").replace("<svg", '<svg style="width:28px;height:28px"')} 3 รายการ</span></div>
 <div style="display:grid;gap:16px;margin-top:30px">
  ${row("low", "low", "สูตรไก่ 1L", "kai", 4, 14, "low", "เหลือ 4")}
  ${row("low", "low", "ซุปเปอร์บูฟ 3G", "superboof", 3, 10, "low", "เหลือ 3")}
  ${row("out", "low", "ไมอามี่ 1G", "miami", 0, 0, "out", "หมดแล้ว")}
 </div>
 <p class="sub" style="margin-top:22px;font-size:26px">กดปุ่ม <b style="color:var(--gold)">+10</b> ใต้ข้อความเพื่อรับของเข้าทันที</p>
</div></div>` };

items["card-new-order"] = { w: 1280, h: 720, html: `
<div class="card"><div class="pad">
 <div class="head"><div><p class="sub" style="font-size:26px">ออเดอร์ใหม่</p><h1 style="font-size:72px;color:var(--gold)">SPK-4F7K</h1></div><span class="pill live">เพิ่งเข้า 1 นาที</span></div>
 <div class="row" style="margin-top:22px;gap:56px">
  <div style="flex:1.2"><div class="ol"><span>สูตรแดง 1L ×2</span><b>฿100</b></div><div class="ol"><span>สูตรเงิน 1L ×1</span><b>฿50</b></div><div class="ol"><span>คิง 1G ×1</span><b>฿40</b></div>
   <div class="ol" style="border:0;font-size:40px;font-family:Kanit;font-weight:700"><span>รวม</span><b style="color:var(--gold)">฿190</b></div><p class="sub">ส่งฟรี · บุญศิริ ซอย 6 – ปากน้ำ</p></div>
  <div style="flex:1;display:grid;align-content:center;gap:8px">
   <div class="steps"><div class="step on"><div class="dot">${svg("order")}</div>รับออเดอร์</div><div class="bar"></div><div class="step"><div class="dot">${svg("delivery")}</div>กำลังส่ง</div><div class="bar"></div><div class="step"><div class="dot">${svg("done")}</div>ส่งแล้ว</div></div>
  </div></div>
</div></div>` };

const stamps = Array.from({ length: 10 }, (_, i) => i < 7 ? `<img src="src/stamp-on.png" style="width:100%">` : i === 9 ? `<img src="src/stamp-free.png" style="width:100%">` : `<img src="src/stamp-off.png" style="width:100%;opacity:.85">`).join("");
items["card-vip-member"] = { w: 1080, h: 1350, html: `
<div class="card" style="width:1080px;height:1350px"><div class="pad" style="inset:64px 72px">
 <div class="head"><img src="src/logo.png" style="height:110px"><span class="pill">${svg("vip").replace("<svg", '<svg style="width:30px;height:30px"')} VIP CLUB</span></div>
 <div style="margin-top:40px;display:flex;align-items:center;gap:36px">
  <img src="src/mascot.png" style="width:240px;height:240px;object-fit:cover;border-radius:50%;box-shadow:0 0 0 6px var(--gold),0 16px 40px rgba(0,0,0,.6)">
  <div><p class="sub" style="font-size:28px">สมาชิก</p><h1 style="font-size:72px">คุณสมชาย</h1><p class="disp" style="font-size:44px;color:var(--gold);letter-spacing:.08em;margin-top:6px">JSPK-0042</p></div>
 </div>
 <div class="kpi" style="margin-top:44px;display:flex;justify-content:space-between;align-items:center"><div><span style="font-size:28px">แต้มสะสม</span><b style="color:var(--gold);font-size:96px">7<small style="font-size:44px;color:var(--muted)"> / 10</small></b></div><p class="sub" style="font-size:28px;text-align:right">อีก 3 แต้ม<br><b style="color:var(--em2)">รับฟรี 1 รายการ</b></p></div>
 <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:18px;margin-top:34px">${stamps}</div>
 <p class="sub" style="margin-top:34px;text-align:center;font-size:26px">ทุก 100 บาท = 1 แต้ม · ครบ 10 แต้มแลกฟรี</p>
</div></div>` };

const tiles = [["stock", ""], ["low", "warn"], ["order", ""], ["money", "em"], ["delivery", "em"], ["slip", ""], ["vip", ""], ["stamp", "em"], ["chart", "em"], ["expense", "warn"], ["income", "em"], ["done", "em"]];
for (const [k, c] of tiles) items[`icon-${k}`] = { w: 512, h: 512, transparent: true, html: `<div class="tile ${c}"><div class="face">${svg(k)}</div></div>` };

const btns = [["btn-stock", "p", "stock", "สต๊อก"], ["btn-orders", "d", "order", "ออเดอร์ค้าง"], ["btn-today", "g", "money", "ยอดวันนี้"], ["btn-low", "w", "low", "ใกล้หมด"], ["btn-done", "p", "done", "ส่งแล้ว"], ["btn-slip", "d", "slip", "สแกนสลิป"]];
for (const [n, c, k, t] of btns) items[n] = { w: 640, h: 128, transparent: true, html: `<div class="btn ${c}">${svg(k)}${t}</div>` };

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
for (const [name, it] of Object.entries(items)) {
  const file = path.join(here, `.${name}.html`);
  fs.writeFileSync(file, `<!doctype html><meta charset=utf-8><style>${css}body{background:${it.transparent ? "transparent" : "#000"};width:${it.w}px;height:${it.h}px;overflow:hidden}</style>${it.html}`);
  const p = await ctx.newPage();
  await p.setViewportSize({ width: it.w, height: it.h });
  await p.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, `${name}.png`), omitBackground: !!it.transparent, clip: { x: 0, y: 0, width: it.w, height: it.h } });
  await p.close();
  fs.unlinkSync(file);
  console.log("✓", name);
}
await browser.close();

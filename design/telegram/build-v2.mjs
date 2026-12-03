// New-art Telegram graphics (AI mascot art + the ORIGINAL logo, unchanged) → public/brand/telegram/v2
import fs from "node:fs"; import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "../../node_modules/playwright/index.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../public/brand/telegram/v2"); fs.mkdirSync(out, { recursive: true });
const css = `@import url('https://fonts.googleapis.com/css2?family=Kanit:wght@400;600;700;800&display=swap');
*{box-sizing:border-box;margin:0;padding:0}body{font-family:Kanit,sans-serif;color:#fff;overflow:hidden}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.frame{position:absolute;inset:18px;border-radius:34px;border:3px solid rgba(255,196,0,.75);box-shadow:inset 0 0 40px rgba(0,166,81,.25)}
.logo{position:absolute;filter:drop-shadow(0 10px 24px rgba(0,0,0,.7))}
h1{font-weight:800;line-height:1.05;text-shadow:0 6px 24px rgba(0,0,0,.6)} .g{color:#FFC400} .m{color:#cfe3d6;font-weight:400}
.pill{display:inline-flex;align-items:center;gap:12px;border-radius:999px;font-weight:600;color:#FFC400;background:rgba(5,8,22,.6);box-shadow:inset 0 0 0 3px rgba(255,196,0,.7)}
.pill::before{content:"";width:14px;height:14px;border-radius:50%;background:#3fd68a;box-shadow:0 0 14px #3fd68a}
.shade-l{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,8,22,.92) 0%,rgba(5,8,22,.55) 45%,transparent 70%)}
.shade-t{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,8,22,.85) 0%,rgba(5,8,22,.2) 40%,transparent 55%,rgba(5,8,22,.75) 100%)}`;
const L = `src="../src/logo.png"`;
const items = {
  "profile-1280": { w: 640, h: 640, html: `<div class="bg" style="background-image:url(../src/v2/avatar.jpg)"></div>` },
  "profile-logo-1280": { w: 640, h: 640, html: `<div class="bg" style="background-image:url(../src/v2/avatar.jpg);filter:brightness(.55)"></div><div style="position:absolute;inset:0;background:radial-gradient(circle,transparent 30%,rgba(5,8,22,.8) 75%)"></div><img class="logo" ${L} style="left:40px;width:560px;top:410px">` },
  "welcome-2560x1440": { w: 1280, h: 720, html: `<div class="bg" style="background-image:url(../src/v2/hero.jpg)"></div><div class="shade-l"></div><div class="frame"></div>
    <img class="logo" ${L} style="left:70px;top:70px;width:420px">
    <div style="position:absolute;left:76px;top:300px"><h1 style="font-size:84px">ยินดีต้อนรับ<br><span class="g">ทีม JAGUAR SPK</span></h1>
    <p class="m" style="font-size:30px;margin-top:20px">ศูนย์ควบคุมร้าน · สต๊อก · ยอดขาย · ลงรายจ่าย</p>
    <div class="pill" style="margin-top:34px;padding:14px 30px;font-size:30px">พิมพ์ /login ตามด้วย PIN</div></div>` },
  "banner-2560x1280": { w: 1280, h: 640, html: `<div class="bg" style="background-image:url(../src/v2/hero.jpg)"></div><div class="shade-l"></div><div class="frame"></div>
    <img class="logo" ${L} style="left:70px;top:80px;width:480px">
    <div style="position:absolute;left:78px;top:340px"><h1 style="font-size:66px">บอทร้าน <span class="g">JAGUAR SPK</span></h1>
    <p class="m" style="font-size:30px;margin-top:14px">สรุปยอดเรียลไทม์ · สลิป OCR · สต๊อกสินค้า</p></div>` },
  "cover-3280x1248": { w: 1640, h: 624, html: `<div class="bg" style="background-image:url(../src/v2/hero.jpg);background-position:center 30%"></div><div class="shade-l"></div><div class="frame"></div>
    <img class="logo" ${L} style="left:90px;top:120px;width:560px"><p class="m" style="position:absolute;left:100px;top:420px;font-size:34px">ศูนย์ควบคุมร้าน <span class="g">JAGUAR SPK</span> · สมุทรปราการ</p>` },
  "welcome-story-2160x3840": { w: 1080, h: 1920, html: `<div class="bg" style="background-image:url(../src/v2/story.jpg)"></div><div class="shade-t"></div><div class="frame"></div>
    <img class="logo" ${L} style="left:220px;top:100px;width:640px">
    <div style="position:absolute;left:0;right:0;top:420px;text-align:center"><h1 style="font-size:86px">ยินดีต้อนรับ<br><span class="g">ทีม JAGUAR SPK</span></h1></div>
    <div style="position:absolute;left:0;right:0;bottom:120px;text-align:center"><div class="pill" style="padding:20px 44px;font-size:40px">พิมพ์ /login ตามด้วย PIN</div></div>` },
  "welcome-square-2160": { w: 1080, h: 1080, html: `<div class="bg" style="background-image:url(../src/v2/avatar.jpg);background-size:78%;background-repeat:no-repeat;background-position:center 120%;background-color:#050816"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,#050816 0%,rgba(5,8,22,.6) 40%,transparent 60%)"></div><div class="frame"></div>
    <img class="logo" ${L} style="left:300px;top:50px;width:480px">
    <div style="position:absolute;left:0;right:0;top:280px;text-align:center"><h1 style="font-size:64px">ยินดีต้อนรับ <span class="g">ทีมงาน</span></h1></div>` },
};
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ deviceScaleFactor: 2 });
for (const [name, it] of Object.entries(items)) {
  const file = path.join(here, `.v2-${name}.html`); const dir = path.join(here, "v2tmp"); fs.mkdirSync(dir, { recursive: true });
  const f2 = path.join(dir, `${name}.html`);
  fs.writeFileSync(f2, `<!doctype html><meta charset=utf-8><style>${css}body{width:${it.w}px;height:${it.h}px;position:relative;background:#050816}</style>${it.html}`);
  const p = await ctx.newPage(); await p.setViewportSize({ width: it.w, height: it.h });
  await p.goto(pathToFileURL(f2).href, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, `${name}.png`) }); await p.close(); fs.unlinkSync(f2); console.log("✓", name);
}
fs.rmSync(path.join(here, "v2tmp"), { recursive: true, force: true });
await browser.close();

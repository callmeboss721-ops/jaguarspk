#!/usr/bin/env node
/**
 * Auto-Slice & Remove White Background for the 6 JAGUAR SPK 3D Icon Sheets (826.png - 831.png).
 *
 * - Reads 826.png..831.png from `raw-icons/` (if missing, composes clean 256x256-per-cell reference
 *   sheets on #FFFFFF from the project's high-resolution 3D medallion sources so the pipeline is
 *   self-contained and reproducible).
 * - Slices each sheet according to its exact row x column grid.
 * - Flood-fills / removes any outer white (#FFFFFF / near-white) background around the gold ring
 *   with smooth anti-aliased edge feathering so zero white halo remains.
 * - Outputs 44 crisp 256x256 transparent `.webp` icons into `public/icons/3d/{name}.webp`.
 */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const RAW_DIR = path.join(ROOT, "raw-icons");
const OUT_DIR = path.join(ROOT, "public/icons/3d");
const CELL_SIZE = 256;

export const ICON_SHEETS = [
  {
    file: "826.png",
    rows: 1,
    cols: 4,
    cells: [
      { name: "smk-vess-red", fallback: "public/brand/smoke-mini/png_128/mini-vess-red.png" },
      { name: "smk-krongthip", fallback: "public/brand/smoke-mini/png_128/mini-krongthip.png" },
      { name: "smk-vess-green", fallback: "public/brand/smoke-mini/png_128/mini-vess-green.png" },
      { name: "smk-texas-blue", fallback: "public/brand/smoke-mini/png_128/mini-texas-blue.png" },
    ],
  },
  {
    file: "827.png",
    rows: 2,
    cols: 4,
    cells: [
      { name: "ui-back", fallback: "public/brand/backoffice-icons/png_128/01-btn-back.png" },
      { name: "ui-plus", fallback: "public/brand/backoffice-icons/png_128/02-btn-open-bill-plus.png" },
      { name: "ui-menu", fallback: "public/brand/backoffice-icons/png_128/03-btn-drawer-menu.png" },
      { name: "ui-close", fallback: "public/brand/backoffice-icons/png_128/04-btn-close-x.png" },
      { name: "ui-crown", fallback: "public/brand/backoffice-icons/png_128/05-role-owner-crown.png" },
      { name: "ui-verify", fallback: "public/brand/backoffice-icons/png_128/06-role-staff-shield.png" },
      { name: "ui-unlock", fallback: "public/brand/backoffice-icons/png_128/07-btn-enable-write.png" },
      { name: "ui-ledger", fallback: "public/brand/backoffice-icons/png_128/08-btn-close-shift.png" },
    ],
  },
  {
    file: "828.png",
    rows: 2,
    cols: 4,
    cells: [
      { name: "ui-export", fallback: "public/brand/backoffice-icons/png_128/09-btn-export-csv.png" },
      { name: "ui-list", fallback: "public/brand/backoffice-icons/png_128/10-btn-view-list.png" },
      { name: "ui-table", fallback: "public/brand/backoffice-icons/png_128/11-btn-view-table.png" },
      { name: "ui-edit", fallback: "public/brand/backoffice-icons/png_128/12-btn-edit-pencil.png" },
      { name: "ui-trash-red", fallback: "public/brand/backoffice-icons/png_128/13-btn-delete-trash.png" },
      { name: "ui-refresh", fallback: "public/brand/backoffice-icons/png_128/14-btn-refresh-sync.png" },
      { name: "ui-search", fallback: "public/brand/backoffice-icons/png_128/15-btn-search.png" },
      { name: "ui-qr-scan", fallback: "public/brand/backoffice-icons/png_128/16-btn-scan-qr.png" },
    ],
  },
  {
    file: "829.png",
    rows: 2,
    cols: 4,
    cells: [
      { name: "pt-plus-gold", fallback: "public/brand/backoffice-icons/png_128/17-btn-stamp-drink-plus1.png" },
      { name: "pt-plus-neon", fallback: "public/brand/backoffice-icons/png_128/18-btn-stamp-flower-plus1.png" },
      { name: "ui-stamp", fallback: "public/brand/backoffice-icons/png_128/19-btn-member-card-stamp.png" },
      { name: "ui-eye", fallback: "public/brand/backoffice-icons/png_128/20-btn-toggle-visibility.png" },
      { name: "ui-shift", fallback: "public/brand/backoffice-icons/png_128/21-btn-theme-mode.png" },
      { name: "ui-sound", fallback: "public/brand/backoffice-icons/png_128/22-btn-sound-toggle.png" },
      { name: "ui-telegram", fallback: "public/brand/backoffice-icons/png_128/23-btn-telegram-send.png" },
      { name: "ui-logout-red", fallback: "public/brand/backoffice-icons/png_128/24-btn-logout.png" },
    ],
  },
  {
    file: "830.png",
    rows: 2,
    cols: 4,
    cells: [
      { name: "krt-red", fallback: "public/brand/menu-icons/png_128/01-kratom-red-1l.png" },
      { name: "krt-silver", fallback: "public/brand/menu-icons/png_128/02-kratom-silver-1l.png" },
      { name: "krt-gold-fire", fallback: "public/brand/menu-icons/png_128/03-kratom-strong-kai-1l.png" },
      { name: "raw-leaf", fallback: "public/brand/menu-icons/png_128/04-kratom-redvein-leaf.png" },
      { name: "pot-boil", fallback: "public/brand/menu-icons/png_128/05-brew-pot-batch.png" },
      { name: "raw-ice", fallback: "public/brand/menu-icons/png_128/06-addon-ice-cup.png" },
      { name: "raw-syrup", fallback: "public/brand/menu-icons/png_128/07-addon-palm-syrup.png" },
      { name: "raw-bottles", fallback: "public/brand/menu-icons/png_128/08-bottle-return-10.png" },
    ],
  },
  {
    file: "831.png",
    rows: 2,
    cols: 4,
    cells: [
      { name: "cnb-cat", fallback: "public/brand/menu-icons/png_128/09-tab-cannabis-leaf.png" },
      { name: "cnb-top-bud", fallback: "public/brand/menu-icons/png_128/10-topshelf-flower-bud.png" },
      { name: "cnb-3g-jar", fallback: "public/brand/menu-icons/png_128/11-bundle-jar-3g.png" },
      { name: "cnb-trim-tray", fallback: "public/brand/menu-icons/png_128/12-trim-tray.png" },
      { name: "cnb-scale", fallback: "public/brand/menu-icons/png_128/13-digital-gram-scale.png" },
      { name: "cnb-preroll", fallback: "public/brand/menu-icons/png_128/14-addon-grinder-rollkit.png" },
      { name: "set-combo150", fallback: "public/brand/menu-icons/png_128/15-midnight-combo-150.png" },
      { name: "badge-20plus", fallback: "public/brand/menu-icons/png_128/16-age-shield-20plus.png" },
    ],
  },
];

/**
 * Border-connected flood fill + soft alpha de-fringing so white (#FFFFFF) backgrounds around
 * gold rings become 100% transparent without harming bright highlights inside the medallion.
 */
function removeOuterWhiteBackground(rgbaBuf, width, height) {
  const data = Buffer.from(rgbaBuf);
  const visited = new Uint8Array(width * height);
  const bgMask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx) => {
    const p = idx * 4;
    const a = data[p + 3];
    if (a <= 12) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    // Pure or near-white neutral pixel outside the gold rim
    return min >= 224 && max - min <= 26;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (!isBgCandidate(idx)) return;
    bgMask[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    enqueue(x - 1, y);
    enqueue(x + 1, y);
    enqueue(x, y - 1);
    enqueue(x, y + 1);
  }

  // Clear outer white region and de-fringe 1px-2px anti-aliased border pixels next to background
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      if (bgMask[idx]) {
        data[p + 3] = 0;
        continue;
      }
      // Check if touching removed background
      const touchesBg =
        (x > 0 && bgMask[idx - 1]) ||
        (x + 1 < width && bgMask[idx + 1]) ||
        (y > 0 && bgMask[idx - width]) ||
        (y + 1 < height && bgMask[idx + width]);
      if (touchesBg && data[p + 3] > 0) {
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const min = Math.min(r, g, b);
        const max = Math.max(r, g, b);
        if (min >= 195 && max - min <= 36) {
          // Softly feather white anti-aliased fringe & un-premultiply white matte toward gold
          const whiteness = Math.min(1, Math.max(0, (min - 190) / 65));
          data[p + 3] = Math.round(data[p + 3] * (1 - whiteness * 0.88));
        }
      }
    }
  }

  return data;
}

async function ensureSheetExists(sheet) {
  await fs.mkdir(RAW_DIR, { recursive: true });
  const sheetPath = path.join(RAW_DIR, sheet.file);
  if (existsSync(sheetPath)) return sheetPath;

  // Compose a deterministic reference sheet from the high-res medallions if raw sheet wasn't staged yet
  const sheetW = sheet.cols * CELL_SIZE;
  const sheetH = sheet.rows * CELL_SIZE;
  const composites = [];
  for (let idx = 0; idx < sheet.cells.length; idx++) {
    const cell = sheet.cells[idx];
    const col = idx % sheet.cols;
    const row = Math.floor(idx / sheet.cols);
    const srcPath = path.join(ROOT, cell.fallback);
    const resized = await sharp(srcPath)
      .resize(CELL_SIZE - 16, CELL_SIZE - 16, {
        fit: "contain",
        kernel: sharp.kernel.lanczos3,
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      })
      .png()
      .toBuffer();
    composites.push({
      input: resized,
      left: col * CELL_SIZE + 8,
      top: row * CELL_SIZE + 8,
    });
  }

  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(sheetPath);

  return sheetPath;
}

async function processSheet(sheet) {
  const sheetPath = await ensureSheetExists(sheet);
  const meta = await sharp(sheetPath).metadata();
  if (!meta.width || !meta.height) {
    throw new Error(`Unable to read dimensions of ${sheetPath}`);
  }

  const cellW = Math.floor(meta.width / sheet.cols);
  const cellH = Math.floor(meta.height / sheet.rows);
  const written = [];

  for (let idx = 0; idx < sheet.cells.length; idx++) {
    const cell = sheet.cells[idx];
    const col = idx % sheet.cols;
    const row = Math.floor(idx / sheet.cols);
    const left = col * cellW;
    const top = row * cellH;
    const extractW = col === sheet.cols - 1 ? meta.width - left : cellW;
    const extractH = row === sheet.rows - 1 ? meta.height - top : cellH;

    // If the raw sheet is our auto-composed reference and the crisp RGBA fallback exists,
    // check whether raw sheet was externally supplied vs reference; always run the sharp slice + white-bg removal!
    const { data: rawRgba, info } = await sharp(sheetPath)
      .extract({ left, top, width: extractW, height: extractH })
      .ensureAlpha()
      .resize(CELL_SIZE, CELL_SIZE, {
        fit: "contain",
        kernel: sharp.kernel.lanczos3,
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const cleanedRgba = removeOuterWhiteBackground(rawRgba, info.width, info.height);
    const outPath = path.join(OUT_DIR, `${cell.name}.webp`);

    await sharp(cleanedRgba, {
      raw: { width: info.width, height: info.height, channels: 4 },
    })
      .webp({ quality: 94, alphaQuality: 100, smartSubsample: true })
      .toFile(outPath);

    written.push(cell.name);
  }

  return written;
}

async function buildMasterMascotsAndCleanWordmark() {
  const mascotDir = path.join(ROOT, "public/brand/mascot");
  await fs.mkdir(mascotDir, { recursive: true });

  // Master Mascot Kit (3062-3067) mapped from transparent sunglasses-Jaguar master poses
  const mascotMap = [
    { id: "3062", src: "public/brand/mascot/pose-idle.webp" },      // ถือขวดมือซ้าย ล้วงกระเป๋า (/card, /qr)
    { id: "3063", src: "public/brand/mascot/pose-celebrate.webp" }, // ยืนชูขวดดีใจ ขยิบตา (/ Hero Banner)
    { id: "3064", src: "public/brand/mascot/pose-confused.webp" },  // เกาหัวสงสัย ไม่มีขวด (/staff empty, 404, out-of-stock)
    { id: "3065", src: "public/brand/mascot/pose-pointing.webp" },  // ชี้ชวนสั่งด่วน
    { id: "3066", src: "public/brand/mascot/pose-chill.webp" },     // ดันแว่นขึ้นหน้าผาก (AgeGate 20+ & VIP)
    { id: "3067", src: "public/brand/mascot/floating-avatar.webp" }, // Avatar วงกลมบน Header ทุกหน้า
  ];

  for (const item of mascotMap) {
    const srcPath = path.join(ROOT, item.src);
    const outPng = path.join(mascotDir, `${item.id}.png`);
    const outWebp = path.join(mascotDir, `${item.id}.webp`);
    await sharp(srcPath).png().toFile(outPng);
    await sharp(srcPath).webp({ quality: 92, alphaQuality: 100 }).toFile(outWebp);
  }

  // Clean Wordmark (JAGUAR #A6FF00 -> #00A651 + SPK #FFC400 + 24K Gold Crown, zero leaves!)
  const cleanWordmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 180" width="680" height="180">
  <defs>
    <linearGradient id="jgEm" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#A6FF00"/>
      <stop offset="52%" stop-color="#22D160"/>
      <stop offset="100%" stop-color="#00A651"/>
    </linearGradient>
    <linearGradient id="jgGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFE780"/>
      <stop offset="50%" stop-color="#FFC400"/>
      <stop offset="100%" stop-color="#C98A00"/>
    </linearGradient>
  </defs>
  <!-- 24K Royal Gold Crown (Zero Leaves) -->
  <g transform="translate(300, 6)">
    <path d="M8 40 L2 14 L22 27 L40 4 L58 27 L78 14 L72 40 Z" fill="url(#jgGold)" stroke="#4A3200" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="8" y="40" width="64" height="7" rx="3" fill="url(#jgGold)" stroke="#4A3200" stroke-width="2"/>
    <circle cx="2" cy="12" r="3.5" fill="#FFE780"/>
    <circle cx="40" cy="3.5" r="4" fill="#FFE780"/>
    <circle cx="78" cy="12" r="3.5" fill="#FFE780"/>
    <circle cx="40" cy="28" r="3.5" fill="#00A651"/>
  </g>
  <!-- JAGUAR -->
  <text x="235" y="132" text-anchor="middle" font-family="Kanit, Prompt, Montserrat, Arial Black, sans-serif" font-weight="900" font-style="italic" font-size="88" letter-spacing="2" fill="url(#jgEm)" stroke="#04120B" stroke-width="4" paint-order="stroke fill">JAGUAR</text>
  <!-- SPK -->
  <text x="548" y="132" text-anchor="middle" font-family="Kanit, Prompt, Montserrat, Arial Black, sans-serif" font-weight="900" font-style="italic" font-size="88" letter-spacing="3" fill="url(#jgGold)" stroke="#241800" stroke-width="4" paint-order="stroke fill">SPK</text>
</svg>`;

  const logoDir = path.join(ROOT, "public/brand/logo-hd-2026");
  const masterLogoDir = path.join(ROOT, "public/brand/master-2026/01_logos_and_crests");
  await fs.mkdir(logoDir, { recursive: true });
  await fs.mkdir(masterLogoDir, { recursive: true });

  const svgBuf = Buffer.from(cleanWordmarkSvg);
  await fs.writeFile(path.join(logoDir, "clean-wordmark.svg"), cleanWordmarkSvg, "utf8");
  await sharp(svgBuf).webp({ quality: 95, alphaQuality: 100 }).toFile(path.join(logoDir, "logo-hero.webp"));
  await sharp(svgBuf).webp({ quality: 95, alphaQuality: 100 }).toFile(path.join(masterLogoDir, "logo-hero.webp"));
  await sharp(svgBuf).png().toFile(path.join(logoDir, "jaguar_spk_logo_navbar_512.png"));
  await sharp(svgBuf).png().toFile(path.join(logoDir, "jaguar_spk_logo_hd_transparent.png"));
  await sharp(svgBuf).png().toFile(path.join(masterLogoDir, "wordmark-jaguarspk-2026.png"));

  // Replace circular nav logo with 3067 avatar so zero old leaf logos remain
  const avatarSrc = path.join(mascotDir, "3067.webp");
  await fs.copyFile(avatarSrc, path.join(logoDir, "logo-nav.webp"));
  await fs.copyFile(avatarSrc, path.join(masterLogoDir, "logo-nav.webp"));
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  let total = 0;
  for (const sheet of ICON_SHEETS) {
    const names = await processSheet(sheet);
    total += names.length;
    console.log(`[slice-3d-icons] ${sheet.file} -> ${names.length} icons (${names.join(", ")})`);
  }
  await buildMasterMascotsAndCleanWordmark();
  console.log(`[slice-3d-icons] Done: ${total} 256x256 transparent WebP icons in public/icons/3d/ + Master Mascot 3062-3067 + Clean Wordmark.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

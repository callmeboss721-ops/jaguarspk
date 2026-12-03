/** Thai bank-slip OCR: runs fully in the browser (tesseract.js), then parses the text. */
export type SlipInfo = {
  amount: number | null;
  ref: string | null;
  bank: string | null;
  dateIso: string | null;
  raw: string;
};

const BANKS: [string, RegExp][] = [
  ["กสิกรไทย", /กสิกร|kbank|kasikorn/i],
  ["ไทยพาณิชย์", /ไทยพาณิชย์|\bscb\b/i],
  ["กรุงเทพ", /กรุงเทพ|bangkok bank|\bbbl\b/i],
  ["กรุงไทย", /กรุงไทย|krungthai|\bktb\b/i],
  ["กรุงศรี", /กรุงศรี|krungsri|\bbay\b/i],
  ["ทหารไทยธนชาต", /ทหารไทย|ธนชาต|\bttb\b/i],
  ["ออมสิน", /ออมสิน|\bgsb\b/i],
  ["PromptPay", /พร้อมเพย์|promptpay/i],
];

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const normDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));

export function parseSlipText(rawIn: string): SlipInfo {
  const raw = normDigits(rawIn).replace(/[ \t]+/g, " ");
  const flat = raw.replace(/\n/g, " ");

  // Amount: prefer value next to a keyword, else the largest decimal number.
  let amount: number | null = null;
  const kw = flat.match(/(?:จำนวน(?:เงิน)?|amount|ยอดเงิน|ยอดโอน)\s*[:：]?\s*([0-9][0-9,]*\.[0-9]{2})/i);
  if (kw) amount = Number(kw[1].replace(/,/g, ""));
  if (amount == null) {
    const nums = [...flat.matchAll(/(?<![0-9.,])([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})(?![0-9])/g)]
      .map((m) => Number(m[1].replace(/,/g, "")))
      .filter((n) => n > 0 && n < 1_000_000);
    // skip fee lines of 0.00; take the biggest
    if (nums.length) amount = Math.max(...nums);
  }

  // Reference number
  let ref: string | null = null;
  const rm = flat.match(/(?:รหัสอ้างอิง|เลขที่รายการ|เลขอ้างอิง|หมายเลขอ้างอิง|ref(?:erence)?(?:\s*no\.?)?|transaction\s*id)\s*[:：#]?\s*([A-Za-z0-9]{8,})/i);
  if (rm) ref = rm[1].toUpperCase();
  if (!ref) {
    const long = flat.match(/\b([A-Z0-9]{14,28})\b/);
    if (long) ref = long[1];
  }

  const bank = BANKS.find(([, re]) => re.test(flat))?.[0] ?? null;

  // Date: "2 ธ.ค. 69 14:05" / "02/12/2569 14:05" / "2 Dec 2026 14:05"
  let dateIso: string | null = null;
  const time = flat.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/);
  const hh = time ? Number(time[1]) : 0;
  const mm = time ? Number(time[2]) : 0;
  const build = (d: number, mo: number, y: number) => {
    if (y < 100) y += y > 50 ? 2500 : 2000; // 69 → 2569
    if (y > 2400) y -= 543;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    // slips are Bangkok local time (UTC+7)
    return new Date(Date.UTC(y, mo - 1, d, hh - 7, mm)).toISOString();
  };
  const tm = flat.match(/(\d{1,2})\s*(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)\s*(\d{2,4})/);
  if (tm) dateIso = build(Number(tm[1]), TH_MONTHS.indexOf(tm[2]) + 1, Number(tm[3]));
  if (!dateIso) {
    const sm = flat.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
    if (sm) dateIso = build(Number(sm[1]), Number(sm[2]), Number(sm[3]));
  }
  return { amount, ref, bank, dateIso, raw: rawIn };
}

/** Browser-only. Loads tesseract.js lazily (Thai + English). */
export async function ocrSlip(file: File | Blob, onProgress?: (p: number) => void): Promise<SlipInfo> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["tha", "eng"], 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return parseSlipText(data.text);
  } finally {
    await worker.terminate();
  }
}

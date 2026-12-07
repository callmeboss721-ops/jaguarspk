/** Thai bank-slip & cash OCR: supports Vision AI + browser/server tesseract.js fallback. */
export type SlipInfo = {
  amount: number | null;
  ref: string | null;
  bank: string | null;
  dateIso: string | null;
  raw: string;
  sourceType?: "slip" | "cash" | "receipt" | null;
  cashBreakdown?: string | null;
  confidence?: "high" | "medium" | "low" | null;
};

const BANKS: [string, RegExp][] = [
  ["กสิกรไทย", /กสิกร|kbank|kasikorn|k\s*\+?\s*plus|make\s*by\s*kbank|line\s*bk/i],
  ["ไทยพาณิชย์", /ไทยพาณิชย์|\bscb\b|scb\s*easy/i],
  ["กรุงเทพ", /กรุงเทพ|bangkok\s*bank|\bbbl\b/i],
  ["กรุงไทย", /กรุงไทย|krungthai|\bktb\b|next/i],
  ["กรุงศรี", /กรุงศรี|krungsri|\bbay\b|\bkma\b/i],
  ["ทหารไทยธนชาต", /ทหารไทย|ธนชาต|\bttb\b/i],
  ["ออมสิน", /ออมสิน|\bgsb\b|mymo/i],
  ["ธ.ก.ส.", /ธ\.?ก\.?ส\.?|baac/i],
  ["ยูโอบี", /ยูโอบี|\buob\b/i],
  ["ซีไอเอ็มบี", /ซีไอเอ็มบี|\bcimb\b/i],
  ["TrueMoney", /ทรูมันนี่|truemoney/i],
  ["PromptPay", /พร้อมเพย์|promptpay/i],
];

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const normDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));

const CASH_TEXT_DENOMS: [number, string, RegExp][] = [
  [1000, "แบงก์ 1,000", /หนึ่งพันบาท|พันบาท|\b1000\b/i],
  [500, "แบงก์ 500", /ห้าร้อยบาท|\b500\b/i],
  [100, "แบงก์ 100", /หนึ่งร้อยบาท|ร้อยบาท|\b100\b/i],
  [50, "แบงก์ 50", /ห้าสิบบาท|\b50\b/i],
  [20, "แบงก์ 20", /ยี่สิบบาท|\b20\b/i],
];

export function parseSlipText(rawIn: string): SlipInfo {
  const preNorm = normDigits(rawIn)
    // Common OCR digit confusions inside numbers: 50.0O -> 50.00, 1O0.00 -> 100.00, 50,00 -> 50.00
    .replace(/(?<=\d)[Oo](?=\d|\.|,|$)/g, "0")
    .replace(/(?<=\.|,)[Oo]/g, "0")
    .replace(/(\d),(\d{2})(?=\s*(?:บาท|thb|\D|$))/gi, "$1.$2");
  const raw = preNorm.replace(/[ \t]+/g, " ");
  const flat = raw.replace(/\n/g, " ");
  // Strip zero fee phrases so "ค่าธรรมเนียม 0.00" never interferes
  const amtText = flat.replace(/(?:ค่าธรรมเนียม|fee)\s*[:：]?\s*0(?:[.,]00)?\s*(?:บาท|thb)?/gi, " ");

  const bank = BANKS.find(([, re]) => re.test(flat))?.[0] ?? null;

  // Detect Thai banknote OCR fallback (e.g. รัฐบาลไทย / ธนบัตร / หนึ่งร้อยบาท) when no bank slip header exists
  const looksLikeCash = !bank && /(?:รัฐบาลไทย|ธนบัตร|ธนบัตรเป็นเงินที่ชำระหนี้|หนึ่งพันบาท|ห้าร้อยบาท|หนึ่งร้อยบาท|ห้าสิบบาท|ยี่สิบบาท)/i.test(flat);
  if (looksLikeCash) {
    for (const [val, label, re] of CASH_TEXT_DENOMS) {
      if (re.test(flat)) {
        return {
          amount: val,
          ref: null,
          bank: null,
          dateIso: new Date().toISOString(),
          raw: rawIn,
          sourceType: "cash",
          cashBreakdown: `${label} ×1`,
          confidence: "medium",
        };
      }
    }
  }

  // Amount priority:
  // 1) Keyword-adjacent decimal OR integer
  // 2) Non-zero number followed by บาท / THB
  // 3) Largest standalone X.XX decimal > 0
  let amount: number | null = null;
  const kw = amtText.match(/(?:จำนวน(?:เงิน)?|ยอด(?:เงิน|โอน|ชำระ|สุทธิ)|รวม(?:เงิน|ทั้งสิ้น|สุทธิ)?|amount|total)\s*[:：]?\s*฿?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (kw) {
    const v = Number(kw[1].replace(/,/g, ""));
    if (v > 0 && v < 1_000_000) amount = v;
  }
  if (amount == null) {
    const thb = [...amtText.matchAll(/([1-9][0-9]{0,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:บาท|thb)/gi)]
      .map((m) => Number(m[1].replace(/,/g, "")))
      .filter((n) => n > 0 && n < 1_000_000);
    if (thb.length) amount = thb[0];
  }
  if (amount == null) {
    const nums = [...amtText.matchAll(/(?<![0-9.,])([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})(?![0-9])/g)]
      .map((m) => Number(m[1].replace(/,/g, "")))
      .filter((n) => n > 0 && n < 1_000_000);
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
  const looksLikeReceipt = !bank && /(?:ใบเสร็จ|tax\s*invoice|receipt|7-eleven|makro|lotus|big\s*c|vat)/i.test(flat);
  return {
    amount,
    ref,
    bank,
    dateIso,
    raw: rawIn,
    sourceType: looksLikeReceipt ? "receipt" : "slip",
    confidence: amount ? "medium" : "low",
  };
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

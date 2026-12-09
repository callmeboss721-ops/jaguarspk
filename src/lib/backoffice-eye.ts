/**
 * JAGUAR SPK backoffice "Eye-Comfort View Templates".
 *
 * Each template resolves to a base mode (dark/light, which keeps the existing
 * `.fy-dark` Tailwind variant working) plus a `data-eye` palette that
 * `src/styles/backoffice-eye.css` uses to remap surfaces, text and accents.
 * `auto` follows the 24h shift: warm Night Amber 22:00–06:00, Jaguar
 * Obsidian during the day.
 */

export type EyeTemplateId = "jaguar" | "night" | "graphite" | "contrast" | "paper" | "light";
export type EyePreference = EyeTemplateId | "auto";

export type EyeTemplate = {
  id: EyeTemplateId;
  mode: "dark" | "light";
  name: string;
  hint: string;
  /** Swatch preview: background, card, primary text, accent. */
  swatch: [string, string, string, string];
};

export const EYE_STORAGE_KEY = "jg-bo-eye-template-v1";
export const LEGACY_THEME_KEY = "jg-pos-theme-v2";

export const EYE_TEMPLATES: readonly EyeTemplate[] = [
  {
    id: "jaguar",
    mode: "dark",
    name: "Jaguar Obsidian (ค่าเริ่มต้น)",
    hint: "โทนแบรนด์ 2026 · พื้นดำเขียวด้าน ตัวเลขคมชัด ใช้ได้ทั้งวัน",
    swatch: ["#060B08", "#0C1510", "#FFFFFF", "#A6FF00"],
  },
  {
    id: "night",
    mode: "dark",
    name: "กะดึกถนอมสายตา · Night Amber",
    hint: "ตัดแสงฟ้า โทนอุ่นอำพัน ลดอาการตาล้าช่วง 22:00–06:00",
    swatch: ["#0F0C08", "#18130C", "#F2E8D5", "#FFB547"],
  },
  {
    id: "graphite",
    mode: "dark",
    name: "Soft Graphite · ใช้นานไม่ล้า",
    hint: "เทากราไฟต์คอนทราสต์นุ่ม ตัวอักษรขาวนวล เหมาะนั่งทำบัญชีนานๆ",
    swatch: ["#15181D", "#1C2026", "#E4E7EB", "#86E0A0"],
  },
  {
    id: "contrast",
    mode: "dark",
    name: "คมชัดสูง AAA · หน้าร้านแดดจ้า",
    hint: "ดำสนิท ขอบขาวชัด ตัวอักษรใหญ่หนา อ่านง่ายกลางแสงจ้า/สายตายาว",
    swatch: ["#000000", "#0A0A0A", "#FFFFFF", "#B8FF3D"],
  },
  {
    id: "paper",
    mode: "light",
    name: "Daylight Paper · กระดาษถนอมตา",
    hint: "พื้นครีมด้านกันแสงสะท้อน ตัวหนังสือเข้ม เหมาะกะบอสกลางวัน",
    swatch: ["#F3EFE6", "#FBF8F1", "#1E2A22", "#0F7A3D"],
  },
  {
    id: "light",
    mode: "light",
    name: "Light Banking · สว่างสะอาด",
    hint: "โหมดสว่างมาตรฐาน พื้นขาวฟ้า สไตล์แอปธนาคาร",
    swatch: ["#F5F7FB", "#FFFFFF", "#0A1A36", "#00A651"],
  },
] as const;

const IDS = new Set<string>(EYE_TEMPLATES.map((t) => t.id));

export function isEyePreference(v: unknown): v is EyePreference {
  return v === "auto" || (typeof v === "string" && IDS.has(v));
}

export function getEyeTemplate(id: EyeTemplateId): EyeTemplate {
  return EYE_TEMPLATES.find((t) => t.id === id) ?? EYE_TEMPLATES[0];
}

/** Night shift window for `auto`: 22:00 – 05:59 local time. */
export function isNightShiftHour(hour: number): boolean {
  return hour >= 22 || hour < 6;
}

export function resolveEyeTemplate(pref: EyePreference, hour: number): EyeTemplate {
  if (pref === "auto") return getEyeTemplate(isNightShiftHour(hour) ? "night" : "jaguar");
  return getEyeTemplate(pref);
}

/** Read saved preference, migrating the legacy dark/light toggle. */
export function readEyePreference(storage: Pick<Storage, "getItem"> | null | undefined): EyePreference {
  try {
    const saved = storage?.getItem(EYE_STORAGE_KEY);
    if (isEyePreference(saved)) return saved;
    const legacy = storage?.getItem(LEGACY_THEME_KEY);
    if (legacy === "light") return "light";
  } catch {
    /* storage unavailable */
  }
  return "jaguar";
}

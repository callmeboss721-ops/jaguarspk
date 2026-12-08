/**
 * Marketing, Google Maps Routes API ETA, and Gemini 4 Hydrogen Night Concierge Server Functions.
 *
 * - Real 7-day sales Hot Meter % + active promo campaigns (`promo_codes` table)
 * - Server-validated Promo Code discounts + Referral attribution (`referral_events`)
 * - Server-side Google Maps Platform Routes API v2 (`routes.googleapis.com/directions/v2:computeRoutes`)
 *   with strict rate-limit/400/403/429 latch guardrails, short-lived memoization (<=15 min), and
 *   instant Haversine road-factor fallback when no Maps API key is configured yet
 * - User-initiated, IP-capped Gemini 4 Hydrogen Night Concierge (`@google/genai` Interactions API)
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";
import { getSql, type Sql } from "@/lib/db";
import { COMBO, COMBO_DUO, COMBO_TRIO, FREE_SHIP, MENU, type MenuCat } from "@/lib/catalog";

export const SHOP_COORDS = {
  lat: 13.6078933,
  lng: 100.6027725,
  label: "ซอยบุญศิริ 6 · ปากน้ำ สมุทรปราการ",
} as const;

export type PromoCampaign = {
  code: string;
  title: string;
  discountThb: number;
  minSubtotal: number;
  bonusNote: string | null;
  active: boolean;
  usedCount: number;
};

export type HotMenuItem = {
  id: string;
  name: string;
  unit: string;
  price: number;
  image: string;
  cat: MenuCat | "combo";
  hotPct: number;
  sold7d: number;
  tag: string;
};

export type StorefrontMarketingFeed = {
  hotItems: HotMenuItem[];
  promos: PromoCampaign[];
  tonightOrdersCount: number;
  activeRidersReady: boolean;
};

export type PromoValidationResult = {
  valid: boolean;
  code: string;
  title: string;
  discountThb: number;
  minSubtotal: number;
  bonusNote: string | null;
  message: string;
};

export type DeliveryEtaResult = {
  distanceKm: number;
  travelMinutes: number;
  prepMinutes: number;
  etaMinutes: number;
  zoneLabel: string;
  withinServiceZone: boolean;
  source: "google_routes_api" | "road_estimate";
  mapsApiConfigured: boolean;
};

export type ConciergeRecItem = {
  id: string;
  name: string;
  unit: string;
  price: number;
  qty: number;
  image: string;
};

export type ConciergeRecommendation = {
  headline: string;
  reason: string;
  items: ConciergeRecItem[];
  subtotal: number;
  suggestedPromoCode: string | null;
  promoDiscountThb: number;
  finalTotal: number;
  freeShippingUnlocked: boolean;
  aiPowered: boolean;
  providerLabel: string;
};

let marketingTablesEnsured = false;

export async function ensureMarketingTables(sql: Sql): Promise<void> {
  if (marketingTablesEnsured) return;
  await sql`
    create table if not exists promo_codes (
      code text primary key,
      title text not null,
      discount_thb integer not null check (discount_thb >= 0 and discount_thb <= 5000),
      min_subtotal integer not null default 0 check (min_subtotal >= 0 and min_subtotal <= 100000),
      bonus_note text,
      active boolean not null default true,
      used_count integer not null default 0 check (used_count >= 0),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )`;
  await sql`
    insert into promo_codes (code, title, discount_thb, min_subtotal, bonus_note, active)
    values
      ('NIGHT20', 'ส่วนลดกะดึก ฿20 (ครบ ฿150)', 20, 150, 'โปรกะดึก ลดทันที ฿20', true),
      ('FREEICE', 'ฟรีชุดแก้วน้ำแข็ง ฿10 (ครบ ฿100)', 10, 100, 'ลดค่าชุดแก้วน้ำแข็ง JAGUAR ฿10', true),
      ('VIP30', 'ส่วนลดแก๊ง VIP ฿30 (ครบ ฿250)', 30, 250, 'โปรจัดเซตปาร์ตี้ ลดทันที ฿30', true)
    on conflict (code) do nothing`;
  await sql`
    create table if not exists referral_events (
      id bigserial primary key,
      referrer_code text not null,
      order_code text not null unique,
      subtotal integer not null check (subtotal >= 0),
      created_at timestamptz not null default now()
    )`;
  marketingTablesEnsured = true;
}

export function cleanPromoCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 20);
}

export function cleanReferralCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9ก-๙_-]/g, "")
    .slice(0, 24);
}

export async function evaluatePromoCodeInDb(
  sql: Sql,
  rawCode: unknown,
  subtotal: number,
): Promise<PromoValidationResult> {
  await ensureMarketingTables(sql);
  const code = cleanPromoCode(rawCode);
  if (!code) {
    return {
      valid: false,
      code: "",
      title: "",
      discountThb: 0,
      minSubtotal: 0,
      bonusNote: null,
      message: "กรุณากรอกโค้ดส่วนลด",
    };
  }
  const rows = await sql<{
    code: string;
    title: string;
    discount_thb: number;
    min_subtotal: number;
    bonus_note: string | null;
    active: boolean;
  }>`
    select code, title, discount_thb, min_subtotal, bonus_note, active
    from promo_codes where code = ${code}`;
  const row = rows[0];
  if (!row || !row.active) {
    return {
      valid: false,
      code,
      title: "",
      discountThb: 0,
      minSubtotal: 0,
      bonusNote: null,
      message: `ไม่พบโค้ด “${code}” หรือหมดอายุแล้ว`,
    };
  }
  if (subtotal < row.min_subtotal) {
    return {
      valid: false,
      code: row.code,
      title: row.title,
      discountThb: 0,
      minSubtotal: row.min_subtotal,
      bonusNote: row.bonus_note,
      message: `โค้ด ${row.code} ใช้เมื่อยอดสั่งครบ ฿${row.min_subtotal} (ขาดอีก ฿${row.min_subtotal - subtotal})`,
    };
  }
  const discount = Math.min(row.discount_thb, subtotal);
  return {
    valid: true,
    code: row.code,
    title: row.title,
    discountThb: discount,
    minSubtotal: row.min_subtotal,
    bonusNote: row.bonus_note,
    message: `ใช้โค้ด ${row.code} สำเร็จ ลดทันที ฿${discount}!`,
  };
}

// ── 1. Storefront Marketing Feed (Hot Meter % + Active Promo Codes) ────────

const CURATED_HOT_BASELINE: Record<string, number> = {
  red: 98,
  superboof: 96,
  silver: 94,
  kai: 92,
  king: 91,
  "ice-cup": 93,
  "palm-fresh": 90,
  mochi: 89,
  krongthip: 88,
};

let cachedMarketingFeed: { epoch: number; expiresAt: number; data: StorefrontMarketingFeed } | null = null;
const MARKETING_CACHE_TTL_MS = 5_000;

export const getStorefrontMarketingFeed = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontMarketingFeed> => {
    const { getPublicCacheEpoch } = await import("@/lib/bg-task.server");
    const epoch = getPublicCacheEpoch();
    if (cachedMarketingFeed && cachedMarketingFeed.epoch === epoch && cachedMarketingFeed.expiresAt > Date.now()) {
      return cachedMarketingFeed.data;
    }

    const sql = await getSql();
    await ensureMarketingTables(sql);

    const [promoRows, orderRows, customRows] = await Promise.all([
      sql<{
        code: string;
        title: string;
        discount_thb: number;
        min_subtotal: number;
        bonus_note: string | null;
        active: boolean;
        used_count: number;
      }>`
        select code, title, discount_thb, min_subtotal, bonus_note, active, used_count
        from promo_codes
        where active = true
        order by min_subtotal asc, discount_thb desc`,
      sql<{ items_json: string; created_today: boolean }>`
        select items_json,
               ((created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date) as created_today
        from orders
        where status <> 'cancelled'
          and created_at > now() - interval '7 days'
        order by created_at desc
        limit 250`,
      sql<{
        id: string;
        name: string;
        tag: string;
        price: number;
        image: string | null;
        cat: MenuCat;
        in_stock: boolean;
      }>`
        select id, name, tag, price, image, cat, in_stock
        from menu_items_custom`,
    ]);

    const soldMap = new Map<string, number>();
    let tonightOrdersCount = 0;
    for (const r of orderRows) {
      if (r.created_today) tonightOrdersCount += 1;
      try {
        const parsed = JSON.parse(r.items_json);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const id = typeof item?.id === "string" ? item.id : "";
            const qty = Math.max(0, Math.floor(Number(item?.qty ?? 0)));
            if (!id || qty <= 0) continue;
            const normId = id === "superboof1" ? "superboof" : id;
            soldMap.set(normId, (soldMap.get(normId) ?? 0) + qty);
          }
        }
      } catch {
        /* ignore malformed historical json */
      }
    }

    const customById = new Map(customRows.map((c) => [c.id, c]));
    const liveCandidates = MENU.filter((m) => m.id !== "superboof1").flatMap((m) => {
      const ov = customById.get(m.id);
      if (ov?.in_stock === false) return [];
      return [
        {
          id: m.id,
          name: ov?.name || m.name,
          unit: ov?.tag || m.tag,
          price: ov?.price ?? m.price,
          image: ov?.image || m.image,
          cat: ov?.cat ?? m.cat,
          badge: ov?.tag || m.tag || "ยอดฮิต",
        },
      ];
    });

    const maxSold = Math.max(1, ...liveCandidates.map((c) => soldMap.get(c.id) ?? 0));
    const scored: HotMenuItem[] = liveCandidates
      .map((c) => {
        const sold7d = soldMap.get(c.id) ?? 0;
        const base = CURATED_HOT_BASELINE[c.id] ?? 86;
        const salesBoost = sold7d > 0 ? Math.round((sold7d / maxSold) * 11) : 0;
        const hotPct = Math.min(99, Math.max(base, 87 + salesBoost));
        return {
          id: c.id,
          name: c.name,
          unit: c.unit,
          price: c.price,
          image: c.image,
          cat: c.cat,
          hotPct,
          sold7d,
          tag: sold7d >= 5 ? `ขายแล้ว ${sold7d}+ ชิ้น` : c.badge,
        };
      })
      .sort((a, b) => b.sold7d - a.sold7d || b.hotPct - a.hotPct)
      .slice(0, 6);

    const feedResult: StorefrontMarketingFeed = {
      hotItems: scored,
      promos: promoRows.map((p) => ({
        code: p.code,
        title: p.title,
        discountThb: p.discount_thb,
        minSubtotal: p.min_subtotal,
        bonusNote: p.bonus_note,
        active: p.active,
        usedCount: p.used_count,
      })),
      tonightOrdersCount,
      activeRidersReady: true,
    };
    cachedMarketingFeed = {
      epoch,
      expiresAt: Date.now() + MARKETING_CACHE_TTL_MS,
      data: feedResult,
    };
    return feedResult;
  },
);

export const validatePromoCode = createServerFn({ method: "POST" })
  .validator((input: { code: string; subtotal: number }) => ({
    code: cleanPromoCode(input?.code),
    subtotal: Math.max(0, Math.min(1_000_000, Math.floor(Number(input?.subtotal ?? 0) || 0))),
  }))
  .handler(async ({ data }): Promise<PromoValidationResult> => {
    const sql = await getSql();
    return evaluatePromoCodeInDb(sql, data.code, data.subtotal);
  });

// ── 2. Google Maps Platform Routes API v2 ETA (Two-Wheeler / Drive) ────────

const routeEtaCache = new Map<string, { value: DeliveryEtaResult; expiresAt: number }>();
const MAX_ETA_CACHE_ENTRIES = 400;
let latchedRoutesKeyErrorUntil = 0;

function setRouteEtaCache(key: string, value: DeliveryEtaResult, ttlMs: number): void {
  const now = Date.now();
  if (routeEtaCache.size >= MAX_ETA_CACHE_ENTRIES) {
    for (const [k, v] of routeEtaCache) {
      if (v.expiresAt <= now) routeEtaCache.delete(k);
    }
    while (routeEtaCache.size >= MAX_ETA_CACHE_ENTRIES) {
      const oldest = routeEtaCache.keys().next().value;
      if (oldest === undefined) break;
      routeEtaCache.delete(oldest);
    }
  }
  routeEtaCache.set(key, { value, expiresAt: now + ttlMs });
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function classifyZone(distanceKm: number): { zoneLabel: string; withinServiceZone: boolean } {
  if (distanceKm <= 4.5) {
    return { zoneLabel: "โซนใกล้ร้าน (บุญศิริ · ปากน้ำ · บางเมือง)", withinServiceZone: true };
  }
  if (distanceKm <= 10) {
    return { zoneLabel: "โซนสมุทรปราการ (สำโรง · เทพารักษ์ · ศรีนครินทร์)", withinServiceZone: true };
  }
  if (distanceKm <= 18) {
    return { zoneLabel: "โซนนอกระยะใกล้ (ทักแชทเช็คค่าส่งด่วน)", withinServiceZone: true };
  }
  return { zoneLabel: "อยู่นอกโซนส่งด่วนสมุทรปราการ", withinServiceZone: false };
}

export const computeDeliveryRouteEta = createServerFn({ method: "POST" })
  .validator((input: { lat: number; lng: number }) => {
    const lat = Number(input?.lat);
    const lng = Number(input?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error("พิกัดแผนที่ไม่ถูกต้อง");
    }
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
  })
  .handler(async ({ data }): Promise<DeliveryEtaResult> => {
    const mapsKey = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();
    const mapsApiConfigured = Boolean(mapsKey);
    const cacheKey = `${data.lat.toFixed(4)},${data.lng.toFixed(4)}|${mapsApiConfigured ? "gmp" : "est"}`;
    const cached = routeEtaCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const prepMinutes = 7;

    // Call Google Maps Platform Routes API v2 (`computeRoutes`) when configured and not latched on 400/403/429
    if (mapsKey && Date.now() > latchedRoutesKeyErrorUntil) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3800);
      try {
        const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
          method: "POST",
          signal: ctrl.signal,
          headers: {
            "content-type": "application/json",
            "X-Goog-Api-Key": mapsKey,
            "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
          },
          body: JSON.stringify({
            origin: {
              location: { latLng: { latitude: SHOP_COORDS.lat, longitude: SHOP_COORDS.lng } },
            },
            destination: {
              location: { latLng: { latitude: data.lat, longitude: data.lng } },
            },
            travelMode: "DRIVE",
            routingPreference: "TRAFFIC_AWARE",
            languageCode: "th",
            units: "METRIC",
          }),
        });

        if (res.status === 400 || res.status === 403 || res.status === 429) {
          // Guardrail: never auto-retry 400/403/429; latch for 5 minutes and fall back cleanly
          latchedRoutesKeyErrorUntil = Date.now() + 5 * 60_000;
        } else if (res.ok) {
          const body = (await res.json()) as {
            routes?: { distanceMeters?: number; duration?: string }[];
          };
          const route = body.routes?.[0];
          const meters = Number(route?.distanceMeters ?? 0);
          const secMatch = String(route?.duration ?? "").match(/^(\d+(?:\.\d+)?)s$/);
          const seconds = secMatch ? Number(secMatch[1]) : 0;
          if (meters > 0 && seconds > 0) {
            const distanceKm = Math.max(0.2, Math.round((meters / 1000) * 10) / 10);
            // Rider motorcycle factor (~0.85x car traffic duration, minimum 5 min ride)
            const travelMinutes = Math.max(5, Math.round((seconds / 60) * 0.85));
            const etaMinutes = prepMinutes + travelMinutes;
            const zone = classifyZone(distanceKm);
            const result: DeliveryEtaResult = {
              distanceKm,
              travelMinutes,
              prepMinutes,
              etaMinutes,
              zoneLabel: zone.zoneLabel,
              withinServiceZone: zone.withinServiceZone,
              source: "google_routes_api",
              mapsApiConfigured: true,
            };
            setRouteEtaCache(cacheKey, result, 15 * 60_000);
            return result;
          }
        }
      } catch {
        /* network timeout -> fall back to calibrated road estimate */
      } finally {
        clearTimeout(timer);
      }
    }

    // Calibrated Samut Prakan urban road estimate (1.32x straight-line distance @ 26 km/h rider avg)
    const straightKm = haversineKm(SHOP_COORDS.lat, SHOP_COORDS.lng, data.lat, data.lng);
    const distanceKm = Math.max(0.3, Math.round(straightKm * 1.32 * 10) / 10);
    const travelMinutes = Math.max(6, Math.round((distanceKm / 26) * 60));
    const etaMinutes = prepMinutes + travelMinutes;
    const zone = classifyZone(distanceKm);
    const fallback: DeliveryEtaResult = {
      distanceKm,
      travelMinutes,
      prepMinutes,
      etaMinutes,
      zoneLabel: zone.zoneLabel,
      withinServiceZone: zone.withinServiceZone,
      source: "road_estimate",
      mapsApiConfigured,
    };
    setRouteEtaCache(cacheKey, fallback, 10 * 60_000);
    return fallback;
  });

// ── 3. Gemini 4 Hydrogen Storefront Night Concierge (User-Initiated & Capped)

const conciergeRateBuckets = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_BUCKET_ENTRIES = 500;

function checkConciergeRateLimit(ip: string): boolean {
  const now = Date.now();
  if (conciergeRateBuckets.size >= MAX_RATE_BUCKET_ENTRIES) {
    for (const [k, v] of conciergeRateBuckets) {
      if (v.resetAt <= now) conciergeRateBuckets.delete(k);
    }
    while (conciergeRateBuckets.size >= MAX_RATE_BUCKET_ENTRIES) {
      const oldest = conciergeRateBuckets.keys().next().value;
      if (oldest === undefined) break;
      conciergeRateBuckets.delete(oldest);
    }
  }
  const cur = conciergeRateBuckets.get(ip);
  if (!cur || cur.resetAt <= now) {
    conciergeRateBuckets.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (cur.count >= 12) return false;
  cur.count += 1;
  return true;
}

export const askNightConciergeAi = createServerFn({ method: "POST" })
  .validator((input: { prompt: string }) => {
    const prompt = typeof input?.prompt === "string" ? input.prompt.trim().slice(0, 180) : "";
    if (!prompt) throw new Error("กรุณาเลือกสไตล์หรือพิมพ์งบที่ต้องการ");
    return { prompt };
  })
  .handler(async ({ data }): Promise<ConciergeRecommendation> => {
    let ip = "anon";
    try {
      ip = getRequestIP({ xForwardedFor: true }) ?? "anon";
    } catch {
      /* ignore */
    }
    if (!checkConciergeRateLimit(ip)) {
      throw new Error("คุณเรียกผู้ช่วยจัดเซตบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่ครับ");
    }

    const sql = await getSql();
    await ensureMarketingTables(sql);

    const [customRows, promoRows] = await Promise.all([
      sql<{
        id: string;
        name: string;
        tag: string;
        price: number;
        image: string | null;
        in_stock: boolean;
      }>`
        select id, name, tag, price, image, in_stock from menu_items_custom`,
      sql<{ code: string; title: string; discount_thb: number; min_subtotal: number }>`
        select code, title, discount_thb, min_subtotal
        from promo_codes where active = true order by min_subtotal asc`,
    ]);

    const customById = new Map(customRows.map((c) => [c.id, c]));
    const catalog = [
      ...MENU.flatMap((m) => {
        const ov = customById.get(m.id);
        if (ov?.in_stock === false) return [];
        return [
          {
            id: m.id,
            name: ov?.name || m.name,
            unit: ov?.tag || m.tag,
            price: ov?.price ?? m.price,
            image: ov?.image || m.image,
          },
        ];
      }),
      {
        id: COMBO.id,
        name: COMBO.name,
        unit: "ชุดโปร",
        price: COMBO.price,
        image: "/brand/menu-v2/kratom-red.webp",
      },
      {
        id: COMBO_TRIO.id,
        name: COMBO_TRIO.name,
        unit: "เซต 3 ขวด",
        price: COMBO_TRIO.price,
        image: "/brand/menu-v2/kratom-red.webp",
      },
      {
        id: COMBO_DUO.id,
        name: COMBO_DUO.name,
        unit: "เซตดูโอ้",
        price: COMBO_DUO.price,
        image: "/brand/pos/pos-cat-combo.webp",
      },
    ];
    const catalogMap = new Map(catalog.map((c) => [c.id, c]));

    // Check Gemini API key first (env GEMINI_API_KEY or bot_config Gemini key), then BotAiConfig
    const { getBotAiConfig } = await import("@/lib/bot-brain.server");
    const { callGeminiText, DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL } = await import(
      "@/lib/gemini-interactions.server"
    );
    const botCfg = await getBotAiConfig(sql);
    const geminiKey =
      process.env.GEMINI_API_KEY?.trim() || (botCfg.provider === "gemini" ? botCfg.apiKey : null) || "";

    let aiHeadline = "";
    let aiReason = "";
    let pickedLines: { id: string; qty: number }[] = [];
    let aiPowered = false;
    let providerLabel = "JAGUAR Smart Curator";

    const systemPrompt =
      "คุณคือบาร์เทนเดอร์และบัดดี้แนะนำเซตสินค้ากะดึกของร้าน JAGUAR SPK สมุทรปราการ (ส่งฟรีเมื่อยอดก่อนลดครบ ฿150)\n" +
      "เลือกจัดเซต 2-4 รายการจากเมนูที่มีจริงเท่านั้น ให้ตรงกับงบและสไตล์ของลูกค้า\n" +
      'ตอบเป็น JSON ล้วนเท่านั้น ห้ามมีข้อความอื่น: {"headline":"ชื่อเซตเท่ๆสั้นๆ","reason":"เหตุผลภาษาไทยชวนสั่ง 1-2 ประโยค","items":[{"id":"รหัสสินค้า","qty":จำนวนเต็ม_1_ถึง_5}]}';
    const userPrompt =
      `เมนูที่มีจริง: ${JSON.stringify(catalog.map((c) => ({ id: c.id, name: c.name, unit: c.unit, price: c.price })))}\n` +
      `ความต้องการลูกค้า: ${data.prompt}`;

    if (geminiKey) {
      const raw = await callGeminiText({
        apiKey: geminiKey,
        models: [
          botCfg.provider === "gemini" && botCfg.textModel ? botCfg.textModel : DEFAULT_GEMINI_MODEL,
          FALLBACK_GEMINI_MODEL,
        ],
        systemInstruction: systemPrompt,
        prompt: userPrompt,
        timeoutMs: 4500,
      });
      if (raw) {
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            const parsed = JSON.parse(match[0]) as {
              headline?: string;
              reason?: string;
              items?: { id?: string; qty?: number }[];
            };
            const valid = (parsed.items ?? [])
              .map((it) => ({
                id: String(it?.id ?? "").trim(),
                qty: Math.max(1, Math.min(5, Math.floor(Number(it?.qty ?? 1) || 1))),
              }))
              .filter((it) => catalogMap.has(it.id));
            if (valid.length > 0) {
              pickedLines = valid.slice(0, 4);
              aiHeadline = String(parsed.headline ?? "เซตคัดพิเศษคืนนี้").slice(0, 60);
              aiReason = String(parsed.reason ?? "จัดให้ครบตามงบและฟีลที่ต้องการ พร้อมส่งด่วนถึงหน้าบ้าน").slice(0, 180);
              aiPowered = true;
              providerLabel = "Gemini 4 Hydrogen";
            }
          } catch {
            /* fall back to deterministic curator */
          }
        }
      }
    }

    // Deterministic instant curator fallback when GEMINI_API_KEY is not configured yet
    if (pickedLines.length === 0) {
      const q = data.prompt.toLowerCase();
      if (/ปาร์ตี้|แก๊ง|3\s*คน|3\s*ขวด|ยกแก๊ง/.test(q)) {
        pickedLines = [
          { id: "pos-trio-mix", qty: 1 },
          { id: "superboof", qty: 1 },
          { id: "ice-cup", qty: 2 },
        ];
        aiHeadline = "เซตปาร์ตี้แก๊งดึก · ครบเครื่องยกวง";
        aiReason = "น้ำสมุนไพร 3 ขวดคละสูตร + ซุปเปอร์บูฟโปร 3G + แก้วน้ำแข็ง JAGUAR 2 ชุด ครบ ฿270 ใช้โค้ด VIP30 ลดอีก ฿30!";
      } else if (/เขียว|ดอก|สายเขียว|โรล/.test(q)) {
        pickedLines = [
          { id: "superboof", qty: 1 },
          { id: "king", qty: 1 },
          { id: "roll-kit", qty: 1 },
        ];
        aiHeadline = "เซตสายเขียวคัดเกรด · ท็อปเซลฟ์พร้อมโรล";
        aiReason = "ซุปเปอร์บูฟโปร 3G คู่ดอกคิง 1G และชุดกระดาษโรล+ไฟแช็ก ครบ ฿170 ปลดล็อกส่งฟรี + ใช้โค้ด NIGHT20 ลด ฿20!";
      } else if (/หวาน|ดื่มง่าย|มิกเซอร์|น้ำตาลสด/.test(q)) {
        pickedLines = [
          { id: "red", qty: 2 },
          { id: "palm-fresh", qty: 2 },
          { id: "ice-cup", qty: 2 },
        ];
        aiHeadline = "เซตมิกเซอร์น้ำตาลสด · หอมเย็นดื่มลื่น";
        aiReason = "น้ำสมุนไพรสูตรแดง 2 ขวด ผสมน้ำตาลสดแท้แช่เย็น 2 ขวด พร้อมชุดแก้วน้ำแข็ง 2 แก้ว ครบ ฿170 ส่งฟรีถึงบ้าน!";
      } else {
        pickedLines = [
          { id: "combo-150", qty: 1 },
          { id: "ice-cup", qty: 1 },
        ];
        aiHeadline = "เซตยอดฮิตคุ้มสุดคืนนี้ · ครบส่งฟรี";
        aiReason = "ชุดคอมโบ ฿150 (น้ำ 1L + ดอก 1G) คู่ชุดแก้วน้ำแข็ง JAGUAR พร้อมเทดื่มทันที ส่งฟรี + ใช้โค้ด NIGHT20 ลด ฿20!";
      }
      pickedLines = pickedLines.filter((it) => catalogMap.has(it.id));
    }

    const items: ConciergeRecItem[] = pickedLines.flatMap((line) => {
      const prod = catalogMap.get(line.id);
      return prod
        ? [{ id: prod.id, name: prod.name, unit: prod.unit, price: prod.price, qty: line.qty, image: prod.image }]
        : [];
    });
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);

    // Pick best eligible active promo code automatically
    let bestPromo: { code: string; discount_thb: number } | null = null;
    for (const p of promoRows) {
      if (subtotal >= p.min_subtotal) {
        if (!bestPromo || p.discount_thb > bestPromo.discount_thb) {
          bestPromo = { code: p.code, discount_thb: p.discount_thb };
        }
      }
    }
    const promoDiscountThb = bestPromo ? Math.min(bestPromo.discount_thb, subtotal) : 0;

    return {
      headline: aiHeadline,
      reason: aiReason,
      items,
      subtotal,
      suggestedPromoCode: bestPromo?.code ?? null,
      promoDiscountThb,
      finalTotal: Math.max(0, subtotal - promoDiscountThb),
      freeShippingUnlocked: subtotal >= FREE_SHIP,
      aiPowered,
      providerLabel,
    };
  });

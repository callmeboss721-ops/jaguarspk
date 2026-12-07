import { useState } from "react";
import { Check, Clock3, Copy, MapPin, Navigation } from "lucide-react";
import { BrandDisplay, BrandEyebrow } from "@/components/ui/brand-typography";

export const SHOP_LOCATION = {
  title: "Jaguar spk กระท่อม กัญชา น้ำท่อม ใกล้ฉัน",
  address1: "97 56 ซอย บุญศิริ 6 ตำบลปากน้ำ",
  address2: "อ.เมืองสมุทรปราการ จ.สมุทรปราการ",
  lat: 13.6078933,
  lng: 100.6027725,
  placeId: "ChIJDxvJJHuh4jARidTbyNYu1S0",
} as const;

const ENCODED_SHOP_TITLE = encodeURIComponent(SHOP_LOCATION.title);

export const SHOP_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${ENCODED_SHOP_TITLE}&query_place_id=${SHOP_LOCATION.placeId}`;
export const SHOP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${ENCODED_SHOP_TITLE}&destination_place_id=${SHOP_LOCATION.placeId}`;

const EMBED_SRC = `https://maps.google.com/maps?q=${ENCODED_SHOP_TITLE}%2097%2F56%20%E0%B8%8B%E0%B8%AD%E0%B8%A2%20%E0%B8%9A%E0%B8%B8%E0%B8%8D%E0%B8%A8%E0%B8%B4%E0%B8%A3%E0%B8%B4%206&ll=${SHOP_LOCATION.lat},${SHOP_LOCATION.lng}&t=&z=17&hl=th&ie=UTF8&iwloc=B&output=embed`;

export function StoreLocator() {
  const [copied, setCopied] = useState(false);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(
        `${SHOP_LOCATION.title}\n${SHOP_LOCATION.address1} ${SHOP_LOCATION.address2}\n${SHOP_MAPS_URL}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <section id="location" className="section" aria-labelledby="location-title">
      <BrandEyebrow>Store Locator · Samut Prakan</BrandEyebrow>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
        <BrandDisplay as="h2" id="location-title" className="text-3xl sm:text-4xl">
          พิกัดหน้าร้าน JAGUAR SPK
        </BrandDisplay>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
          <Clock3 size={13} /> เปิด 24 ชม. ทุกวัน
        </span>
      </div>

      <div className="panel mt-4 overflow-hidden p-0">
        {/* Interactive Google Maps Embed pinned to exact Place coords */}
        <div className="relative h-64 w-full overflow-hidden bg-[#041a0e] sm:h-72">
          <iframe
            title={SHOP_LOCATION.title}
            src={EMBED_SRC}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full w-full border-0 transition-[filter] duration-300"
            style={{ filter: "invert(92%) hue-rotate(180deg) brightness(0.92) contrast(0.95)" }}
            allowFullScreen
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-emerald-400/20"
          />
        </div>

        {/* Store Details & One-Tap Actions */}
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div>
            <p className="font-display text-lg font-extrabold text-ink">{SHOP_LOCATION.title}</p>
            <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
              <MapPin size={16} className="mt-0.5 shrink-0 text-gold" />
              <span>
                {SHOP_LOCATION.address1} · {SHOP_LOCATION.address2}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={SHOP_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary !min-h-11 !px-4 !text-sm"
              id="locator-place"
            >
              <MapPin size={16} /> เปิดหมุดร้าน Google Maps
            </a>
            <a
              href={SHOP_DIRECTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-gold !min-h-11 !px-4 !text-sm"
              id="locator-directions"
            >
              <Navigation size={16} /> นำทางทันที
            </a>
            <button
              type="button"
              onClick={() => void copyAddress()}
              className="btn btn-ghost !min-h-11 !px-3.5 !text-sm"
              id="locator-copy"
            >
              {copied ? <Check size={15} className="text-em-hi" /> : <Copy size={15} className="text-gold" />}
              {copied ? "คัดลอกแล้ว!" : "คัดลอก"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

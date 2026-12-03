import { useState } from "react";
import { Check, Clock3, Copy, MapPin, Navigation } from "lucide-react";
import { BrandDisplay, BrandEyebrow } from "@/components/ui/brand-typography";

export const SHOP_LOCATION = {
  title: "Jaguar spk กระท่อม กัญชา kratom cannabis",
  address1: "97/56 บุญศิริ ซอย 6",
  address2: "อ.เมืองสมุทรปราการ จ.สมุทรปราการ",
  lat: 13.6100137,
  lng: 100.6007439,
  placeId: "ChIJDxvJJHuh4jARidTbyNYu1S0",
} as const;

export const SHOP_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${SHOP_LOCATION.lat},${SHOP_LOCATION.lng}&query_place_id=${SHOP_LOCATION.placeId}`;
export const SHOP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${SHOP_LOCATION.lat},${SHOP_LOCATION.lng}&destination_place_id=${SHOP_LOCATION.placeId}`;

const EMBED_SRC = `https://maps.google.com/maps?q=${SHOP_LOCATION.lat},${SHOP_LOCATION.lng}&t=&z=16&ie=UTF8&iwloc=B&output=embed`;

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
        <div className="relative h-64 w-full bg-[#041a0e] sm:h-72">
          <iframe
            title={SHOP_LOCATION.title}
            src={EMBED_SRC}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full w-full border-0"
            allowFullScreen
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
            <p className="mt-1 font-mono text-[11px] text-em-hi/80">
              {SHOP_LOCATION.lat}, {SHOP_LOCATION.lng}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={SHOP_DIRECTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary !min-h-11 !px-4 !text-sm"
              id="locator-directions"
            >
              <Navigation size={16} /> นำทาง Google Maps
            </a>
            <button
              type="button"
              onClick={() => void copyAddress()}
              className="btn btn-ghost !min-h-11 !px-4 !text-sm"
              id="locator-copy"
            >
              {copied ? <Check size={15} className="text-em-hi" /> : <Copy size={15} className="text-gold" />}
              {copied ? "คัดลอกแล้ว!" : "คัดลอกพิกัด"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

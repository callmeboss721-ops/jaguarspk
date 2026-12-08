import { useState } from "react";
import { Check, Clock3, Copy, Loader2, LocateFixed, MapPin, Navigation } from "lucide-react";
import { JaguarInteractiveShopMap } from "@/components/delivery-pin-picker";
import { BrandDisplay, BrandEyebrow } from "@/components/ui/brand-typography";
import { computeDeliveryRouteEta, type DeliveryEtaResult } from "@/lib/marketing-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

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
  const [checkingEta, setCheckingEta] = useState(false);
  const [myEta, setMyEta] = useState<DeliveryEtaResult | null>(null);
  const [etaErr, setEtaErr] = useState<string | null>(null);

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

  const checkMyEta = () => {
    unlockSfx();
    playSfx("tap");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setEtaErr("อุปกรณ์ไม่รองรับ GPS — ปักหมุดในตะกร้าตอนสั่งซื้อได้เลย");
      return;
    }
    setCheckingEta(true);
    setEtaErr(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await computeDeliveryRouteEta({
            data: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          });
          setMyEta(res);
        } catch (e) {
          setEtaErr(e instanceof Error ? e.message : "คำนวณระยะทางไม่สำเร็จ");
        } finally {
          setCheckingEta(false);
        }
      },
      () => {
        setCheckingEta(false);
        setEtaErr("กรุณาอนุญาต GPS เพื่อเช็คระยะทาง หรือเลือกโซนในหน้าตะกร้าได้เลย");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  };

  return (
    <section id="location" className="section" aria-labelledby="location-title">
      <BrandEyebrow>พิกัดหน้าร้าน · สมุทรปราการ</BrandEyebrow>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
        <BrandDisplay as="h2" id="location-title" className="text-3xl sm:text-4xl">
          พิกัดหน้าร้าน JAGUAR SPK
        </BrandDisplay>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
          <Clock3 size={13} /> เปิด 24 ชม. ทุกวัน
        </span>
      </div>

      <div className="panel mt-4 overflow-hidden p-0">
        {/* Interactive Dark JAGUAR Google Map (@vis.gl/react-google-maps when key set, dark embed fallback) */}
        <JaguarInteractiveShopMap embedSrc={EMBED_SRC} title={SHOP_LOCATION.title} />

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
            {myEta && (
              <p
                id="locator-live-eta"
                className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200"
              >
                <Check size={14} className="text-emerald-400" />
                <span>
                  ห่างจากคุณ <b>{myEta.distanceKm} กม.</b> · ไรเดอร์ส่งถึงใน{" "}
                  <b className="text-amber-300">~{myEta.etaMinutes} นาที</b> ({myEta.zoneLabel})
                </span>
              </p>
            )}
            {etaErr && <p className="mt-1.5 text-xs font-semibold text-amber-300">{etaErr}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={checkMyEta}
              disabled={checkingEta}
              className="btn btn-ghost !min-h-11 !border-emerald-400/45 !bg-emerald-500/15 !px-3.5 !text-sm !text-emerald-200"
              id="locator-check-eta"
            >
              {checkingEta ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} className="text-emerald-300" />}
              เช็คเวลาส่งถึงฉัน
            </button>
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

        {/* 4-Zone Samut Prakan 24h Delivery Medallions */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-white/10 bg-black/30 p-4 pt-3.5 sm:grid-cols-2 lg:grid-cols-4" id="locator-zones">
          {[
            {
              img: "/brand/master-2026/04_spk_cultural_badges/webp_256/01-spk-phra-samut-chedi.webp",
              zone: "ปากน้ำ · บุญศิริ",
              eta: "~15-20 นาที · ส่งฟรีครบ ฿150",
            },
            {
              img: "/brand/master-2026/04_spk_cultural_badges/webp_256/02-spk-erawan-crest.webp",
              zone: "บางเมือง · สำโรง",
              eta: "~20-30 นาที · ส่งฟรีครบ ฿150",
            },
            {
              img: "/brand/master-2026/04_spk_cultural_badges/webp_256/03-spk-tower-bridge.webp",
              zone: "ท้ายบ้าน · แพรกษา",
              eta: "~25-35 นาที · ส่งด่วน 24 ชม.",
            },
            {
              img: "/brand/master-2026/04_spk_cultural_badges/webp_256/04-spk-bangpu-seagull.webp",
              zone: "บางปู · สุขุมวิท",
              eta: "~30-40 นาที · ส่งด่วน 24 ชม.",
            },
          ].map((z) => (
            <div
              key={z.zone}
              className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/45 p-2.5"
            >
              <img
                src={z.img}
                alt={z.zone}
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="pointer-events-none size-11 shrink-0 select-none object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] sm:size-12"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-[#F3EFE6] sm:text-sm">{z.zone}</p>
                <p className="mt-0.5 truncate text-[11px] text-emerald-300/85">{z.eta}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

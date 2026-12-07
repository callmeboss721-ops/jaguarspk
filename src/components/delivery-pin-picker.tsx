import { useCallback, useEffect, useRef, useState } from "react";
import { APIProvider, AdvancedMarker, Map as GoogleMap, type MapMouseEvent } from "@vis.gl/react-google-maps";
import { Check, Loader2, LocateFixed, MapPin, Navigation, Sparkles, X } from "lucide-react";
import { computeDeliveryRouteEta, SHOP_COORDS, type DeliveryEtaResult } from "@/lib/marketing-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type SelectedDeliveryPin = {
  lat: number;
  lng: number;
  label: string;
  eta: DeliveryEtaResult | null;
};

export const DELIVERY_PIN_STORAGE_KEY = "jg-delivery-pin-v1";

const SAMUT_PRAKAN_ZONES: readonly { id: string; label: string; lat: number; lng: number }[] = [
  { id: "boonsiri", label: "ซอยบุญศิริ / ปากน้ำ", lat: 13.6052, lng: 100.6015 },
  { id: "bangmueang", label: "บางเมือง / โลตัสศรีนครินทร์", lat: 13.6118, lng: 100.6184 },
  { id: "samrong", label: "สำโรง / อิมพีเรียล", lat: 13.6496, lng: 100.5968 },
  { id: "thepharak", label: "เทพารักษ์ กม.1–4", lat: 13.6345, lng: 100.6192 },
  { id: "แพรกษา", label: "แพรกษา / โรบินสัน", lat: 13.5784, lng: 100.6253 },
] as const;

function getClientMapsApiKey(): string {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? "";
  return envKey.trim();
}

/**
 * Interactive Dark JAGUAR Shop Map used by `StoreLocator`.
 * Uses `@vis.gl/react-google-maps` (`<Map>` + `<AdvancedMarker>`) with mandatory
 * `internalUsageAttributionIds={["gmp_git_agentskills_v1"]}` and `mapId="DEMO_MAP_ID"`
 * when `VITE_GOOGLE_MAPS_API_KEY` is configured, or falls back cleanly to Google Maps Embed.
 */
export function JaguarInteractiveShopMap({
  embedSrc,
  title,
}: {
  embedSrc: string;
  title: string;
}) {
  const mapsKey = getClientMapsApiKey();
  if (!mapsKey) {
    return (
      <div className="relative h-64 w-full bg-[#041a0e] sm:h-72">
        <iframe
          title={title}
          src={embedSrc}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="dark-map-iframe h-full w-full border-0"
          style={{ filter: "invert(92%) hue-rotate(180deg) brightness(0.92) contrast(0.95)" }}
          allowFullScreen
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />
      </div>
    );
  }

  return (
    <div className="relative h-64 w-full bg-[#041a0e] sm:h-72">
      <APIProvider apiKey={mapsKey} language="th" region="TH">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          colorScheme="DARK"
          defaultCenter={{ lat: SHOP_COORDS.lat, lng: SHOP_COORDS.lng }}
          defaultZoom={16}
          gestureHandling="cooperative"
          disableDefaultUI={false}
          internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
          className="h-full w-full"
        >
          <AdvancedMarker position={{ lat: SHOP_COORDS.lat, lng: SHOP_COORDS.lng }} title={title}>
            <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-400 bg-[#062114] px-3 py-1 text-xs font-extrabold text-amber-200 shadow-[0_6px_18px_rgba(0,0,0,0.7)]">
              <MapPin size={14} className="text-amber-400" />
              <span>JAGUAR SPK · บุญศิริ 6</span>
            </div>
          </AdvancedMarker>
        </GoogleMap>
      </APIProvider>
    </div>
  );
}

/**
 * Customer Delivery Pin-Drop & Live Rider ETA Calculator (`CartSheet`).
 * Calculates road distance & rider ETA from ซอยบุญศิริ 6 via Google Maps Platform Routes API v2.
 */
export function DeliveryPinPicker({
  value,
  onChange,
}: {
  value: SelectedDeliveryPin | null;
  onChange: (next: SelectedDeliveryPin | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [locating, setLocating] = useState(false);
  const [loadingEta, setLoadingEta] = useState(false);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const lastFetchedCoordRef = useRef<string>("");
  const mapsKey = getClientMapsApiKey();

  const resolveEtaForPin = useCallback(
    async (lat: number, lng: number, label: string) => {
      const coordKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      const nextBase: SelectedDeliveryPin = {
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        label,
        eta: value?.eta ?? null,
      };
      onChange(nextBase);

      if (lastFetchedCoordRef.current === coordKey && value?.eta) return;
      lastFetchedCoordRef.current = coordKey;
      setLoadingEta(true);
      setGeoErr(null);
      try {
        const eta = await computeDeliveryRouteEta({ data: { lat, lng } });
        const resolved: SelectedDeliveryPin = {
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          label,
          eta,
        };
        onChange(resolved);
        try {
          localStorage.setItem(DELIVERY_PIN_STORAGE_KEY, JSON.stringify(resolved));
        } catch {
          /* ignore storage quota */
        }
      } catch (e) {
        setGeoErr(e instanceof Error ? e.message : "คำนวณระยะทางไม่สำเร็จ");
      } finally {
        setLoadingEta(false);
      }
    },
    [onChange, value?.eta],
  );

  // Restore saved pin once on mount
  useEffect(() => {
    if (value) return;
    try {
      const raw = localStorage.getItem(DELIVERY_PIN_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SelectedDeliveryPin;
      if (parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
        onChange(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [onChange, value]);

  const handleUseCurrentGps = () => {
    unlockSfx();
    playSfx("tap");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoErr("เบราว์เซอร์ไม่รองรับ GPS — เลือกโซนด้านล่างแทนได้เลย");
      return;
    }
    setLocating(true);
    setGeoErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setExpanded(true);
        void resolveEtaForPin(pos.coords.latitude, pos.coords.longitude, "พิกัด GPS ปัจจุบัน");
      },
      () => {
        setLocating(false);
        setGeoErr("ไม่ได้รับสิทธิ์ GPS — แตะเลือกโซนใกล้บ้านด้านล่างแทนได้เลย");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    const ll = ev.detail.latLng;
    if (!ll) return;
    unlockSfx();
    playSfx("tap");
    void resolveEtaForPin(ll.lat, ll.lng, "หมุดที่ปักบนแผนที่");
  };

  const clearPin = () => {
    unlockSfx();
    playSfx("tap");
    lastFetchedCoordRef.current = "";
    onChange(null);
    try {
      localStorage.removeItem(DELIVERY_PIN_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      id="cart-delivery-pin-card"
      className="mx-5 mt-2 rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#061d11] via-[#071610] to-[#130f06] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-amber-400/45 bg-amber-400/15 text-amber-300">
            <MapPin size={15} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold text-white sm:text-sm">
              ปักหมุดจุดส่ง &amp; เช็คเวลาถึง (ETA)
            </p>
            <p className="truncate text-[11px] text-emerald-100/70">
              {value?.eta
                ? `${value.label} · ${value.eta.distanceKm} กม. · ถึงใน ~${value.eta.etaMinutes} นาที`
                : "ไรเดอร์วิ่งตรงจากซอยบุญศิริ 6 ไม่ต้องอธิบายทางซ้ำ"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {value && (
            <button
              type="button"
              onClick={clearPin}
              aria-label="ล้างหมุดจัดส่ง"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/70 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            id="cart-toggle-pin-picker"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setExpanded((v) => !v);
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-400/15 px-2.5 text-[11px] font-extrabold text-amber-200 transition active:scale-95"
          >
            <Navigation size={12} />
            <span>{expanded ? "พับเก็บ" : value ? "แก้หมุด" : "ปักหมุด"}</span>
          </button>
        </div>
      </div>

      {/* Live ETA Badge when pinned */}
      {value?.eta && (
        <div
          id="cart-eta-summary"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1.5 text-[11px]"
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200">
            <Check size={13} className="text-emerald-400" />
            <span>
              ระยะทาง <b>{value.eta.distanceKm} กม.</b> · ไรเดอร์ถึงประมาณ{" "}
              <b className="text-amber-300">{value.eta.etaMinutes} นาที</b>
            </span>
          </span>
          <span className="truncate text-[10px] text-emerald-100/70">{value.eta.zoneLabel}</span>
        </div>
      )}

      {expanded && (
        <div className="mt-2.5 grid gap-2 border-t border-white/10 pt-2.5">
          {/* GPS + Quick Neighborhood Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="cart-pin-use-gps"
              onClick={handleUseCurrentGps}
              disabled={locating || loadingEta}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow transition hover:bg-emerald-500 active:scale-95 disabled:opacity-60"
            >
              {locating || loadingEta ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <LocateFixed size={13} />
              )}
              <span>ดึงพิกัดปัจจุบัน (GPS)</span>
            </button>

            {SAMUT_PRAKAN_ZONES.map((z) => {
              const active = value?.label === z.label;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    void resolveEtaForPin(z.lat, z.lng, z.label);
                  }}
                  className={`inline-flex min-h-8 items-center rounded-xl border px-2.5 text-[11px] font-bold transition ${
                    active
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-white/12 bg-white/5 text-white/80 hover:border-amber-400/40"
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>

          {geoErr && <p className="text-[11px] font-semibold text-amber-300">{geoErr}</p>}

          {/* Interactive Map Canvas (explicit h-44 height prevents CF2 height collapse) */}
          <div className="relative h-44 w-full overflow-hidden rounded-xl border border-white/15 bg-[#041a0e]">
            {mapsKey ? (
              <APIProvider apiKey={mapsKey} language="th" region="TH">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  colorScheme="DARK"
                  defaultCenter={{
                    lat: value?.lat ?? SHOP_COORDS.lat,
                    lng: value?.lng ?? SHOP_COORDS.lng,
                  }}
                  center={value ? { lat: value.lat, lng: value.lng } : undefined}
                  defaultZoom={14}
                  gestureHandling="greedy"
                  disableDefaultUI
                  onClick={handleMapClick}
                  internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
                  className="h-full w-full"
                >
                  <AdvancedMarker position={{ lat: SHOP_COORDS.lat, lng: SHOP_COORDS.lng }} title="JAGUAR SPK">
                    <div className="rounded-full border border-emerald-300 bg-emerald-950 px-2 py-0.5 text-[10px] font-black text-emerald-200 shadow">
                      ร้าน JAGUAR
                    </div>
                  </AdvancedMarker>
                  {value && (
                    <AdvancedMarker position={{ lat: value.lat, lng: value.lng }} title="จุดจัดส่งของคุณ">
                      <div className="flex items-center gap-1 rounded-full border-2 border-amber-300 bg-amber-500 px-2.5 py-0.5 text-[10px] font-black text-black shadow-lg">
                        <MapPin size={11} /> ส่งที่นี่
                      </div>
                    </AdvancedMarker>
                  )}
                </GoogleMap>
              </APIProvider>
            ) : (
              <iframe
                title="แผนที่จุดจัดส่ง JAGUAR SPK"
                src={`https://maps.google.com/maps?q=${value?.lat ?? SHOP_COORDS.lat},${value?.lng ?? SHOP_COORDS.lng}&z=15&hl=th&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
                style={{ filter: "invert(92%) hue-rotate(180deg) brightness(0.92) contrast(0.95)" }}
              />
            )}
          </div>

          <p className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-white/55">
            <span className="inline-flex items-center gap-1">
              <Sparkles size={10} className="text-amber-300" />
              {mapsKey
                ? "แตะบนแผนที่เพื่อเลื่อนหมุดจุดส่งได้เลย"
                : "กด GPS หรือเลือกโซนเพื่อแนบลิงก์ Google Maps ให้ไรเดอร์อัตโนมัติ"}
            </span>
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_git_agentskills_v1"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-amber-200"
            >
              Google Maps Terms
            </a>
          </p>
        </div>
      )}
    </div>
  );
}

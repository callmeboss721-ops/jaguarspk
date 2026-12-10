import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CleanWordmark } from "@/components/ui/badge-icon";
import { getMemberPortalUrl } from "@/lib/domain-mode";

export const Route = createFileRoute("/qr")({
  head: () => ({
    meta: [
      { title: "สแกนสะสมแต้ม · JAGUAR SPK" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "โปสเตอร์ QR สำหรับสแกนสมัครและเปิดบัตรสะสมแต้ม JAGUAR SPK หน้าเคาน์เตอร์",
      },
    ],
  }),
  component: QrPoster,
});

/** Counter poster: customers scan → land straight on the dedicated stamp card portal. */
function QrPoster() {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    let alive = true;
    const target = getMemberPortalUrl("/card");
    setUrl(target);
    setFailed(false);
    void import("qrcode")
      .then((mod) =>
        mod.default.toDataURL(target, {
          width: 720,
          margin: 1,
          color: { dark: "#06110b", light: "#ffffff" },
        }),
      )
      .then((dataUrl) => {
        if (alive) setSrc(dataUrl);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="wrap grid max-w-md place-items-center py-8 text-center">
      <div className="gate-card relative w-full overflow-hidden" style={{ animation: "none" }}>
        <div className="relative z-10 flex justify-center">
          <CleanWordmark compact showAvatar showCrown />
        </div>
        <img
          src="/brand/mascot/3062.png"
          alt="มาสคอตเสือ JAGUAR SPK ถือขวดล้วงกระเป๋า"
          width={900}
          height={900}
          decoding="async"
          className="relative z-10 mx-auto mt-2 h-36 w-32 object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.75)]"
        />
        <p className="kicker relative z-10 mt-2">คลับสมาชิก JAGUAR SPK</p>
        <h1 className="relative z-10 mt-1 font-display text-3xl font-extrabold italic">สแกนสะสมแต้ม</h1>
        <p className="lede relative z-10 mt-1 text-sm">น้ำ 1 ขวด / กัญชา 1 ถุง = 1 แต้ม · ครบ 10 ฟรี 1</p>
        <div className="mx-auto mt-5 w-full max-w-[18rem] rounded-2xl bg-white p-3 ring-4 ring-[#f2c94c]">
          {src ? (
            <img
              src={src}
              alt="QR สมัครบัตรสะสมแต้ม"
              width={720}
              height={720}
              decoding="async"
              className="w-full"
              id="qr-poster-img"
            />
          ) : failed ? (
            <div
              className="flex aspect-square flex-col items-center justify-center gap-3 p-4 text-center text-[#06110b]"
              role="alert"
              id="qr-poster-error"
            >
              <p className="text-sm font-semibold">ไม่สามารถสร้างคิวอาร์ได้ กรุณาลองโหลดหน้าใหม่</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#06110b] px-4 py-2 text-xs font-bold text-white transition active:scale-95"
                id="qr-poster-reload"
              >
                ลองโหลดใหม่
              </button>
            </div>
          ) : (
            <div
              className="grid aspect-square place-items-center text-sm font-medium text-[#06110b]/70"
              aria-live="polite"
              id="qr-poster-loading"
            >
              กำลังสร้างคิวอาร์…
            </div>
          )}
        </div>
        <ol className="mt-5 grid gap-1.5 text-left text-sm">
          <li>① สแกน QR ด้วยกล้องมือถือ</li>
          <li>② กรอกเบอร์ + ชื่อเล่น + ตั้ง PIN 6 หลัก</li>
          <li>③ โชว์บัตรให้พนักงานปั๊มแต้มตอนจ่ายเงิน</li>
        </ol>
        <p className="mt-4 break-all text-xs text-muted" data-selectable="true">
          {url}
        </p>
        <button type="button" className="btn btn-gold mt-4 w-full print:hidden" onClick={() => window.print()} id="qr-print">
          พิมพ์โปสเตอร์
        </button>
      </div>
    </div>
  );
}

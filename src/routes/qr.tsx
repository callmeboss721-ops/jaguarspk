import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { JaguarMascot } from "@/components/jaguar-mascot";
import QRCode from "qrcode";

export const Route = createFileRoute("/qr")({
  head: () => ({ meta: [{ title: "สแกนสะสมแต้ม · JAGUAR SPK" }] }),
  component: QrPoster,
});

/** Counter poster: customers scan → land straight on the stamp card sign-up. */
function QrPoster() {
  const [src, setSrc] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    const target = `${window.location.origin}/card`;
    setUrl(target);
    void QRCode.toDataURL(target, { width: 720, margin: 1, color: { dark: "#06110b", light: "#ffffff" } }).then(setSrc);
  }, []);

  return (
    <div className="wrap grid max-w-md place-items-center py-8 text-center">
      <div className="gate-card w-full" style={{ animation: "none" }}>
        <JaguarMascot variant="admin-vip" className="mx-auto -mt-16 h-32 w-28" autoWink tapLine="สแกนรับแต้มเลยค่ะ ✨" />
        <p className="kicker mt-2">Jaguar Club</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold italic">สแกนสะสมแต้ม</h1>
        <p className="lede mt-1 text-sm">ทุก ฿100 = 1 แต้ม · ครบ 10 แถมฟรี 1</p>
        <div className="mx-auto mt-5 w-full max-w-[18rem] rounded-2xl bg-white p-3 ring-4 ring-[#f2c94c]">
          {src ? <img src={src} alt="QR สมัครบัตรสะสมแต้ม" className="w-full" id="qr-poster-img" /> : <div className="aspect-square" />}
        </div>
        <ol className="mt-5 grid gap-1.5 text-left text-sm">
          <li>① สแกน QR ด้วยกล้องมือถือ</li>
          <li>② กรอกเบอร์ + ชื่อเล่น + ตั้ง PIN 6 หลัก</li>
          <li>③ โชว์บัตรให้พนักงานปั๊มแต้มตอนจ่ายเงิน</li>
        </ol>
        <p className="mt-4 break-all text-xs text-muted">{url}</p>
        <button type="button" className="btn btn-gold mt-4 w-full print:hidden" onClick={() => window.print()} id="qr-print">
          พิมพ์โปสเตอร์
        </button>
      </div>
    </div>
  );
}

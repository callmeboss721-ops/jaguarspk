import type { ErrorComponentProps } from "@tanstack/react-router";
import { Compass, Home, RefreshCw, ShoppingBag, TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองโหลดหน้าใหม่อีกครั้ง";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#050816] px-5 py-10 text-center text-white">
      <div className="w-full max-w-md rounded-3xl border border-[#00A651]/35 bg-[#0D1F10] p-6">
        <img
          src="/brand/mascot/3064.png"
          alt="มาสคอตเสือ JAGUAR SPK สงสัย"
          width={120}
          height={166}
          decoding="async"
          className="mx-auto h-32 w-auto select-none object-contain"
        />
        <p className="mt-3 font-display text-xs font-bold tracking-[0.2em] text-[#FFC400]">
          JAGUAR SPK
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
          เกิดข้อผิดพลาดที่ไม่คาดคิด
        </h1>
        <p
          className="mt-3 rounded-2xl border border-[#00A651]/25 bg-[#050816] px-4 py-3 text-sm break-words text-[#FFC400]"
          role="alert"
          id="app-error-message"
        >
          {errorMessage(error)}
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#A6FF00] px-4 font-display text-sm font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
            id="error-reload"
          >
            <RefreshCw size={16} /> ลองโหลดใหม่
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#00A651]/35 bg-[#0B1220] px-4 text-sm font-semibold text-white no-underline transition hover:border-[#00A651] active:scale-95"
            id="error-home"
          >
            <Home size={16} /> กลับหน้าแรก
          </a>
        </div>
      </div>
    </main>
  );
}

export function AppNotFoundComponent() {
  return (
    <main
      className="flex min-h-[75vh] flex-col items-center justify-center bg-[#050816] px-5 py-12 text-center text-white"
      id="app-not-found"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#00A651]/35 bg-[#0D1F10] p-6">
        <img
          src="/brand/mascot/3064.png"
          alt="มาสคอตเสือ JAGUAR SPK ไม่พบหน้าที่ต้องการ"
          width={120}
          height={166}
          decoding="async"
          className="mx-auto h-32 w-auto select-none object-contain"
        />
        <p className="mt-3 font-display text-xs font-bold tracking-[0.2em] text-[#FFC400]">
          JAGUAR SPK · 404
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
          ไม่พบหน้าที่ต้องการ
        </h1>
        <p className="mt-3 rounded-2xl border border-[#00A651]/25 bg-[#050816] px-4 py-3 text-sm text-[#94A3B8]">
          ลิงก์ที่เปิดอาจถูกย้ายหรือไม่มีอยู่ในระบบ สามารถกลับหน้าแรกหรือเลือกชมเมนูคืนนี้ได้ทันที
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <a
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#A6FF00] px-4 font-display text-sm font-extrabold text-[#050816] no-underline transition hover:brightness-105 active:scale-95"
            id="not-found-home"
          >
            <Home size={16} /> กลับหน้าแรก
          </a>
          <a
            href="/#menu"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#00A651]/35 bg-[#0B1220] px-4 text-sm font-semibold text-white no-underline transition hover:border-[#00A651] active:scale-95"
            id="not-found-menu"
          >
            <ShoppingBag size={16} /> ดูเมนูคืนนี้
          </a>
        </div>
      </div>
    </main>
  );
}

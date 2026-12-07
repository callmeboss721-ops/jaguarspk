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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#060807] px-5 py-10 text-center text-[#f3eee3]">
      <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#0b1f14] to-[#060d09] p-6 shadow-2xl">
        <span
          className="mx-auto grid size-14 place-items-center rounded-2xl border border-amber-400/40 bg-amber-400/10 text-amber-300"
          aria-hidden="true"
        >
          <TriangleAlert className="size-8" strokeWidth={2} />
        </span>
        <p className="mt-4 font-display text-xs font-bold tracking-[0.2em] text-amber-300/90">
          JAGUAR SPK
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-[#f3eee3]">
          เกิดข้อผิดพลาดที่ไม่คาดคิด
        </h1>
        <p
          className="mt-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm break-words text-amber-200/90"
          role="alert"
          id="app-error-message"
        >
          {errorMessage(error)}
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary min-h-11 w-full text-sm"
            id="error-reload"
          >
            <RefreshCw size={16} /> ลองโหลดใหม่
          </button>
          <a
            href="/"
            className="btn btn-ghost min-h-11 w-full text-sm no-underline"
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
      className="flex min-h-[75vh] flex-col items-center justify-center bg-[#060807] px-5 py-12 text-center text-[#f3eee3]"
      id="app-not-found"
    >
      <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#0b1f14] to-[#060d09] p-6 shadow-2xl">
        <span
          className="mx-auto grid size-14 place-items-center rounded-2xl border border-amber-400/40 bg-amber-400/10 text-amber-300"
          aria-hidden="true"
        >
          <Compass className="size-8" strokeWidth={2} />
        </span>
        <p className="mt-4 font-display text-xs font-bold tracking-[0.2em] text-amber-300/90">
          JAGUAR SPK · 404
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-[#f3eee3]">
          ไม่พบหน้าที่ต้องการ
        </h1>
        <p className="mt-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-[#d6d0c4]">
          ลิงก์ที่เปิดอาจถูกย้ายหรือไม่มีอยู่ในระบบ สามารถกลับหน้าแรกหรือเลือกชมเมนูคืนนี้ได้ทันที
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <a
            href="/"
            className="btn btn-primary min-h-11 w-full text-sm no-underline"
            id="not-found-home"
          >
            <Home size={16} /> กลับหน้าแรก
          </a>
          <a
            href="/#menu"
            className="btn btn-ghost min-h-11 w-full text-sm no-underline"
            id="not-found-menu"
          >
            <ShoppingBag size={16} /> ดูเมนูคืนนี้
          </a>
        </div>
      </div>
    </main>
  );
}

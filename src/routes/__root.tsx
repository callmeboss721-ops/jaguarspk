import { useEffect } from "react";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { ShopProvider } from "@/lib/loyalty";
import { ShopShell } from "@/components/shop-shell";
import { StaffGate } from "@/components/staff-gate";
import { getStaffMode } from "@/lib/loyalty-api";
import appCss from "../styles.css?url";

const APP_NAME = "JAGUAR SPK";

function RootDocument() {
  useEffect(() => {
    void import("@/lib/sfx").then((m) => m.unlockSfx()).catch(() => {});
  }, []);

  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <StaffGate getMode={getStaffMode}>
            <ShopProvider>
              <ShopShell>
                <Outlet />
              </ShopShell>
            </ShopProvider>
          </StaffGate>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "เครื่องดื่มสมุนไพรและบัตรสมาชิก JAGUAR SPK เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ ส่งฟรีเมื่อครบ 150฿",
      },
      { name: "theme-color", content: "#060807" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700&family=Kanit:wght@600;700;800&display=swap",
      },
      { rel: "preload", as: "image", href: "/brand/logo-hd-2026/logo-hero.webp" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icons/icon-192.png" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
    ],
  }),
  component: RootDocument,
});

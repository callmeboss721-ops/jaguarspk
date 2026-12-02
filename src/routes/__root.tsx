import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { ShopProvider } from "@/lib/loyalty";
import { ShopShell } from "@/components/shop-shell";
import appCss from "../styles.css?url";

const APP_NAME = "JAGUAR SPK";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "เครื่องดื่มสมุนไพรและบัตรสมาชิก JAGUAR SPK เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ ส่งฟรีเมื่อครบ 150฿",
      },
      { name: "theme-color", content: "#00a651" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Kanit:wght@600;700;800&family=Prompt:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  component: () => (
    <html lang="th" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <ShopProvider>
            <ShopShell>
              <Outlet />
            </ShopShell>
          </ShopProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});

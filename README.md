# JAGUAR SPK

ระบบหน้าร้าน + หลังบ้าน 24 ชม. จังหวัดสมุทรปราการ

- **Storefront:** https://jaguarspk420.netlify.app
- **Back-office (staff):** https://jaguarspk420.netlify.app/staff

## Tech Stack

TypeScript · React 19 · TanStack Start/Router/Query · Tailwind CSS 4 · Radix UI · Zustand · React Hook Form · Zod · Recharts · PostgreSQL (Kysely + PGLite สำหรับ local) · Better Auth · Vite/Nitro บน Vercel · Playwright · Node test runner

## Getting Started

```bash
npm install
npm run dev        # http://localhost:8080
```

ฐานข้อมูล: ถ้าไม่ตั้ง `DATABASE_URL` ระบบจะใช้ **PGLite** (embedded Postgres) ในเครื่องอัตโนมัติ — ห้ามรัน `db:migrate` กับฐาน Production โดยไม่ผ่านการอนุมัติ

## Scripts

| Command | ความหมาย |
|---|---|
| `npm run dev` | เริ่ม dev server |
| `npm run build` | build สำหรับ production |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | eslint |
| `npm test` | unit tests (scripts + lib ที่ต้องใช้ PGLite) |
| `node --experimental-strip-types --test src/lib/*.test.ts` | unit tests ทั้งโฟลเดอร์ `src/lib` |
| `npm run db:migrate` | migrate DB — **local/PGLite เท่านั้น ห้าม prod** |

## โครงสร้างโปรเจกต์

```
src/routes/            หน้าทั้งหมด (/staff เป็น back-office)
src/components/        UI components (ui/, staff/)
src/lib/               business logic, API (server functions), tests
src/styles/            design tokens — jaguar-executive-dark-v3.css
public/brand/          สินทรัพย์แบรนด์ (รูปสินค้าจริง locked — ห้ามแก้)
public/icons/          3D icons สี canonical
migrations/            SQL migrations
scripts/               migration plan, env wrappers, checks
e2e/                   Playwright specs
```

## Design System — Executive Dark v3.0

- **Fonts:** Kanit (800) · Prompt (400/500/600) · JetBrains Mono (700, tabular-nums สำหรับตัวเลขบิล)
- **Colors (locked):** `#050816` canvas · `#0D1F10` · `#A6FF00` accent · `#00A651` · `#FFC400` gold · `#0088FF` · `#F59E0B` · `#FF453A` · `#A855F7` · `#94A3B8`
- Semantic group colors: เงินสด `#16A36A` · โอน QR `#38BDF8` · เครื่องดื่ม `#F59E0B` · รายจ่าย `#EF4444` · ปิดกะ/เซฟ `#E0B85A` · สต็อก/JG01 `#A855F7`
- Mobile-first, dark mode (`fy-dark`), เผื่อ safe-area ไม่ให้ bottom nav บังเนื้อหา

## Security & Financial Guardrails

- Auth & role ต้องตรวจ **ฝั่ง server** ทุก request (`staff.server.ts` / `staff-gate`) ห้ามเชื่อ client-side อย่างเดียว
- ห้ามเดาสูตรการเงิน — อ่านโค้ดจริงต้นทาง/ปลายทางก่อนแก้ (`sales-totals.ts` `expectedShiftCash`, `ledger.server.ts`, `vault-api.ts`)
- ห้ามซ่อนส่วนต่างเงินสดด้วย `Math.min()` — ต้อง flag เตือนเสมอ
- ห้ามเปิดเผย Secret/Token/Credentials ใน log, commit, หรือคำตอบ
- ห้ามแก้รูปสินค้าจริงใน `public/brand/menu/*` (`isProtectedRealProductPhoto`)
- Deploy ค่า default เป็น **Preview** เท่านั้น ห้าม `--prod` เว้นแต่เจ้าของโปรเจกต์สั่งชัดเจน

## Reference Packs (root `*.zip`)

Blueprint packs ที่ root เป็น source of truth ด้าน UI/UX:

- `JAGUAR-SPK-Staff-BillHistory-Blueprint-Pack.zip` — รายการบิล 6 หมวด + preview HTML
- `JAGUAR-SPK-Full-UI-Blueprint-v3.2-Master-Pack.zip` / `...-Ultimate-v3.3...zip` — blueprint หน้า Overview, POS, Shift Close, Inventory
- packs อื่น — icons, FX, buttons/empty states, backgrounds, Telegram bot

รายละเอียดการติดตั้งอยู่ใน `INSTALL_PROMPT.md` ภายในแต่ละ pack — ห้าม copy `reference/` หรือ `preview/` เข้า `public/`

## Testing

- Unit: `npm test` และ `node --experimental-strip-types --test src/lib/*.test.ts`
- E2E: Playwright (`e2e/`) — รันเฉพาะเคสที่เกี่ยวข้องเมื่อดีบั๊ก
- ก่อนส่งงานต้องรัน `typecheck` + `lint` + tests จริง และรายงานผลดิบ

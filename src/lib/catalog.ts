export const LINE_ID = "@880beqva";
export const LINE_URL = "https://line.me/R/ti/p/@880beqva";
export const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=JAGUAR%20SPK%20Samut%20Prakan&query_place_id=ChIJDxvJJHuh4jARidTbyNYu1S0";
export const FREE_SHIP = 150;
export const STAMP_GOAL = 10;

export type MenuCat = "bottle" | "flower" | "smoke" | "addon" | "promo_gy";

export type MenuItem = {
  id: string;
  name: string;
  tag: string;
  price: number;
  cat: MenuCat;
  image: string;
  note: string;
};

export const MENU: MenuItem[] = [
  {
    id: "red",
    name: "สูตรแดง 1L",
    tag: "ขายดีอันดับ 1",
    price: 50,
    cat: "bottle",
    image: "/assets/icons/products_modern/ic-kratom-red-1l.png",
    note: "สูตรดั้งเดิม เข้มกลมกล่อม แช่เย็นจัด",
  },
  {
    id: "silver",
    name: "สูตรเงิน 1L",
    tag: "นุ่มละมุน",
    price: 50,
    cat: "bottle",
    image: "/assets/icons/products_modern/ic-kratom-silver-1l.png",
    note: "รสนุ่ม ดื่มง่าย หวานน้อย",
  },
  {
    id: "kai",
    name: "สูตรไก่ 1L",
    tag: "เข้มข้นจัดเต็ม",
    price: 50,
    cat: "bottle",
    image: "/assets/icons/products_modern/ic-kratom-gold-1l.png",
    note: "เข้มข้นที่สุด สำหรับสายจัดเต็ม",
  },
  {
    id: "cap-gy",
    name: "แคปซูลเขียว-เหลือง",
    tag: "แผงละ 50",
    price: 50,
    cat: "promo_gy",
    image: "/brand/menu/pro-cap-gy.webp",
    note: "หมวดโปรเขียว-เหลือง · แผงละ 50 บาท (รับหน้าร้าน)",
  },
  {
    id: "fatech-syrup",
    name: "ยาน้ำฟาเทค",
    tag: "ขวดละ 70",
    price: 70,
    cat: "promo_gy",
    image: "/brand/menu/pro-fatech.webp",
    note: "หมวดโปรเขียว-เหลือง · ขวดละ 70 บาท (รับหน้าร้าน)",
  },
  {
    id: "set-150-cap2fa1",
    name: "เซต 150 (แคป 2 + ฟา 1)",
    tag: "โปรเซต 150",
    price: 150,
    cat: "promo_gy",
    image: "/brand/menu/pro-set-150.webp",
    note: "แคปซูลเขียว-เหลือง 2 แผง + ยาน้ำฟาเทค 1 ขวด ชุดคุ้ม 150 บาท",
  },
  {
    id: "set-200-cap3fa1",
    name: "เซต 200 (แคป 3 + ฟา 1)",
    tag: "โปรเซต 200",
    price: 200,
    cat: "promo_gy",
    image: "/brand/menu/pro-set-200.webp",
    note: "แคปซูลเขียว-เหลือง 3 แผง + ยาน้ำฟาเทค 1 ขวด ชุดใหญ่สุดคุ้ม 200 บาท",
  },
  {
    id: "king",
    name: "คิง (King) 1G",
    tag: "ท็อปเชลฟ์",
    price: 50,
    cat: "flower",
    image: "/brand/menu/cannabis-king.webp",
    note: "ดอกแน่นเกรดท็อป หอมสนเข้ม",
  },
  {
    id: "superboof",
    name: "ซุปเปอร์บูฟ 3G",
    tag: "โปร 3G ร้อย",
    price: 100,
    cat: "flower",
    image: "/brand/menu/cannabis-superboof.webp",
    note: "แพ็กคุ้ม 3 กรัม ราคาเดียว",
  },
  {
    id: "superboof1",
    name: "ซุปเปอร์บูฟ 1G",
    tag: "G ละ 40",
    price: 40,
    cat: "flower",
    image: "/brand/menu/cannabis-superboof.webp",
    note: "ซื้อทีละกรัม · ซื้อ 3G ราคาโปร 100฿",
  },
  {
    id: "mochi",
    name: "โมชิ (Moshi) 1G",
    tag: "แน่นหอมนุ่ม",
    price: 30,
    cat: "flower",
    image: "/brand/menu/cannabis-mochi.webp",
    note: "กลิ่นหวานผลไม้ ควันนุ่ม",
  },
  {
    id: "miami",
    name: "ไมอามี่ 1G",
    tag: "สดชื่นสายเขียว",
    price: 25,
    cat: "flower",
    image: "/brand/menu/cannabis-miami.webp",
    note: "กลิ่นซิตรัสสดชื่น",
  },
  {
    id: "trim",
    name: "ซุปเปอร์บูฟ ทริม 1G",
    tag: "ทริม G ละ 15",
    price: 15,
    cat: "flower",
    image: "/brand/menu/cannabis-trim.webp",
    note: "เศษใบคัดพิเศษ สายประหยัด",
  },
  {
    id: "vess-red",
    name: "บุหรี่ VESS แดง",
    tag: "ซองละ 35",
    price: 35,
    cat: "smoke",
    image: "/icons/3d/smk-vess-red.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "vess-green",
    name: "บุหรี่ VESS เขียว",
    tag: "ซองละ 35",
    price: 35,
    cat: "smoke",
    image: "/icons/3d/smk-vess-green.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "kruengthip",
    name: "บุหรี่กรองทิพย์",
    tag: "ซองละ 35",
    price: 35,
    cat: "smoke",
    image: "/icons/3d/smk-krongthip.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "texas-blue",
    name: "บุหรี่ TEXAS ฟ้า",
    tag: "ซองละ 40",
    price: 40,
    cat: "smoke",
    image: "/icons/3d/smk-texas-blue.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "palm-fresh",
    name: "น้ำตาลสดแท้แช่เย็น",
    tag: "ขวดละ 25",
    price: 25,
    cat: "addon",
    image: "/brand/menu/addon-palm-fresh.webp",
    note: "หวานหอมธรรมชาติ มิกเซอร์ยอดฮิตดื่มคู่สมุนไพร",
  },
];

export const COMBO = {
  id: "combo-150",
  name: "ชุดคอมโบ 150฿",
  price: 150,
} as const;

export const COMBO_TRIO = {
  id: "pos-trio-mix",
  name: "เซต 3 ขวด 150฿ (คละสูตร)",
  price: 150,
} as const;

export const COMBO_DUO = {
  id: "combo-120",
  name: "เซตดูโอ้ 120฿ (น้ำ 1L + ดอก)",
  price: 120,
} as const;

export type Priced = { id: string; name: string; price: number };

export function findProduct(id: string): Priced | undefined {
  if (id === COMBO.id) return COMBO;
  if (id === COMBO_TRIO.id) return COMBO_TRIO;
  if (id === COMBO_DUO.id) return COMBO_DUO;
  return MENU.find((item) => item.id === id);
}

export function lineMessage(lines: { name: string; qty: number; price: number }[], total: number) {
  const body =
    lines.length === 0
      ? "สนใจสินค้าหน้าร้าน JAGUAR SPK"
      : lines.map((line) => `- ${line.name} x${line.qty} = ${line.price * line.qty}฿`).join("\n");
  const pickup = total === 0 ? "ยังไม่เลือกสินค้า" : "รับสินค้าหน้าร้าน (ชำระเงินสด หรือ โอน/สแกน QR)";
  return `สั่งจองรับหน้าร้าน JAGUAR SPK\n${body}\nรวม ${total}฿\n${pickup}\nซอยบุญศิริ 6 สมุทรปราการ`;
}

export function lineOrderUrl(text: string) {
  return `https://line.me/R/oaMessage/${LINE_ID}/?${encodeURIComponent(text)}`;
}

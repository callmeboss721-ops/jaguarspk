export const LINE_ID = "@880beqva";
export const LINE_URL = "https://line.me/R/ti/p/@880beqva";
export const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Jaguar%20spk%20%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B9%88%E0%B8%AD%E0%B8%A1%20%E0%B8%81%E0%B8%B1%E0%B8%8D%E0%B8%8A%E0%B8%B2%20%E0%B8%99%E0%B9%89%E0%B8%B3%E0%B8%97%E0%B9%88%E0%B8%AD%E0%B8%A1%20%E0%B9%83%E0%B8%81%E0%B8%A5%E0%B9%89%E0%B8%89%E0%B8%B1%E0%B8%99&query_place_id=ChIJDxvJJHuh4jARidTbyNYu1S0";
export const FREE_SHIP = 150;
export const STAMP_GOAL = 10;

export type MenuCat = "bottle" | "flower" | "smoke" | "addon";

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
    image: "/brand/menu/kratom-red.webp",
    note: "สูตรดั้งเดิม เข้มกลมกล่อม แช่เย็นจัด",
  },
  {
    id: "silver",
    name: "สูตรเงิน 1L",
    tag: "นุ่มละมุน",
    price: 50,
    cat: "bottle",
    image: "/brand/menu/kratom-silver.webp",
    note: "รสนุ่ม ดื่มง่าย หวานน้อย",
  },
  {
    id: "kai",
    name: "สูตรไก่ 1L",
    tag: "เข้มข้นจัดเต็ม",
    price: 50,
    cat: "bottle",
    image: "/brand/menu/kratom-kai.webp",
    note: "เข้มข้นที่สุด สำหรับสายจัดเต็ม",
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
    image: "/brand/menu/smoke-vess-red.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "vess-green",
    name: "บุหรี่ VESS เขียว",
    tag: "ซองละ 35",
    price: 35,
    cat: "smoke",
    image: "/brand/menu/smoke-vess-green.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "kruengthip",
    name: "บุหรี่กรองทิพย์",
    tag: "ซองละ 35",
    price: 35,
    cat: "smoke",
    image: "/brand/menu/smoke-krongthip.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "texas-blue",
    name: "บุหรี่ TEXAS ฟ้า",
    tag: "ซองละ 40",
    price: 40,
    cat: "smoke",
    image: "/brand/menu/smoke-texas.webp",
    note: "บุหรี่ซอง",
  },
  {
    id: "ice-cup",
    name: "ชุดแก้วน้ำแข็ง JAGUAR",
    tag: "แก้วละ 10",
    price: 10,
    cat: "addon",
    image: "/brand/menu/addon-ice-cup.webp",
    note: "แก้วใส่น้ำแข็งหลอดเย็นจัด พร้อมเทดื่มทันที",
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
  {
    id: "roll-kit",
    name: "ชุดกระดาษโรล + ไฟแช็ก",
    tag: "ชุดละ 20",
    price: 20,
    cat: "addon",
    image: "/brand/menu/addon-roll-kit.webp",
    note: "กระดาษโรลพร้อมก้นกรองและไฟแช็กพกพา",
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
      ? "สนใจสั่ง JAGUAR SPK"
      : lines.map((line) => `- ${line.name} x${line.qty} = ${line.price * line.qty}฿`).join("\n");
  const ship =
    total >= FREE_SHIP
      ? "ส่งฟรีบางเมือง–ปากน้ำ"
      : total === 0
        ? "ยังไม่เลือกสินค้า"
        : `ขาดอีก ${FREE_SHIP - total}฿ ถึงส่งฟรี`;
  return `สั่ง JAGUAR SPK\n${body}\nรวม ${total}฿\n${ship}\nซอยบุญศิริ 6`;
}

export function lineOrderUrl(text: string) {
  return `https://line.me/R/oaMessage/${LINE_ID}/?${encodeURIComponent(text)}`;
}

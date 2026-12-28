import React from 'react';
import { Clock, MapPin, Phone, Star } from 'lucide-react';
import { JaguarAssetEffect } from './ui/JaguarAssetEffect';
import { FREE_SHIPPING_ZONE_LABEL, STORE_ADDRESS } from '@/lib/store-info';

const REVIEW_LINK = 'https://search.google.com/local/writereview?placeid=ChIJDxvJJHuh4jARidTbyNYu1S0';

export function SamutPrakanSeoSection() {
  return (
    <section
      aria-labelledby="spk-local-seo-heading"
      className="max-w-3xl mx-auto px-4 py-6 space-y-4 text-[#E8F5EC] min-w-0 overflow-x-hidden"
    >
      <div className="rounded-2xl bg-[#0D1711] border border-[#A6FF00]/20 p-4 space-y-3">
        <h2 id="spk-local-seo-heading" className="text-base font-extrabold text-[#A6FF00]">
          ร้านน้ำสมุนไพร สมุทรปราการ ส่งดึก 24 ชม. · ซอยบุญศิริ 6
        </h2>
        <p className="text-xs text-[#9BB0A3] leading-relaxed">
          <strong className="text-white">JAGUAR SPK</strong> บริการน้ำสมุนไพรแช่เย็น 1 ลิตร
          สูตรแดง สูตรเงิน และสูตรไก่ ต้มสดใหม่ทุกหม้อ สะอาด เข้มข้น ลื่นคอ
          พร้อมบริการส่งดึกตลอด 24 ชั่วโมง ครอบคลุมพื้นที่{' '}
          <strong className="text-white">ซอยบุญศิริ 6 · บางเมือง · ปากน้ำ · เมืองสมุทรปราการ</strong>{' '}
          สั่งครบ ฿150 หรือ 3 ขวด ส่งฟรี{FREE_SHIPPING_ZONE_LABEL}{" "}ถึงหน้าบ้านใน ~30 นาที
        </p>

        <div className="grid grid-cols-1 gap-2 text-xs pt-1">
          <div className="flex items-start gap-2 text-white/90">
            <JaguarAssetEffect preset="crown-foil" focal size={22}><MapPin className="w-4 h-4 text-[#FFC400] shrink-0" /></JaguarAssetEffect>
            <span>{STORE_ADDRESS.full}</span>
          </div>
          <div className="flex items-center gap-2 text-white/90">
            <Clock className="w-4 h-4 text-[#A6FF00] shrink-0" />
            <span>เปิด 24 ชั่วโมง ทุกวัน · LINE: @880beqva</span>
          </div>
          <div className="flex items-center gap-2 text-white/90">
            <Phone className="w-4 h-4 text-[#00E599] shrink-0" />
            <a href="tel:0996125914" className="underline decoration-[#A6FF00]/50">099-612-5914</a>
          </div>
        </div>

        <a
          href={REVIEW_LINK}
          target="_blank"
          rel="noreferrer"
          className="mt-2 w-full py-2.5 px-4 rounded-xl bg-[#16261C] border border-[#FFC400]/45 text-[#FFC400] text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-[#1E3325] transition-colors"
        >
          <Star className="w-4 h-4 fill-[#FFC400] text-[#FFC400]" />
          <span>รีวิว 5 ดาวบน Google Maps รับฟรี +1 แต้มทันที</span>
        </a>
      </div>
    </section>
  );
}

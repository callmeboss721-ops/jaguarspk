import { createFileRoute } from "@tanstack/react-router";
import { StampCard } from "@/components/stamp-card";

export const Route = createFileRoute("/cannabis-card")({
  head: () => ({
    meta: [
      { title: "บัตรกัญชา · JAGUAR SPK" },
      {
        name: "description",
        content:
          "บัตรสะสมแต้มดอกกัญชาคัดเกรด JAGUAR SPK ทุก 100฿ รับ 1 แต้ม ครบ 10 แต้มแถมฟรี 1 สิทธิพิเศษสำหรับสมาชิกอายุ 20 ปีขึ้นไป",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/cannabis-card" }],
  }),
  component: CannabisCardPage,
});

function CannabisCardPage() {
  return (
    <div className="py-6">
      <StampCard kind="cannabis" />
    </div>
  );
}

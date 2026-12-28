import { createFileRoute } from "@tanstack/react-router";
import { StampCard } from "@/components/stamp-card";

export const Route = createFileRoute("/card")({
  head: () => ({
    meta: [
      { title: "บัตรกระท่อม · JAGUAR SPK" },
      {
        name: "description",
        content:
          "บัตรสะสมแต้มน้ำกระท่อม 1 ลิตร JAGUAR SPK ซื้อ 1 ขวด รับ 1 แต้ม ครบ 10 แต้มฟรี 1 ขวด แต้มเก็บในบัญชีใช้ได้ทุกเครื่อง",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk420.netlify.app/card" }],
  }),
  component: KratomCardPage,
});

function KratomCardPage() {
  return (
    <div className="py-6">
      <StampCard kind="kratom" />
    </div>
  );
}

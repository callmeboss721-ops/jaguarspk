import { createFileRoute } from "@tanstack/react-router";
import { StampCard } from "@/components/stamp-card";

export const Route = createFileRoute("/card")({
  head: () => ({ meta: [{ title: "บัตรกระท่อม · JAGUAR SPK" }] }),
  component: KratomCardPage,
});

function KratomCardPage() {
  return (
    <div className="py-6">
      <StampCard kind="kratom" />
    </div>
  );
}

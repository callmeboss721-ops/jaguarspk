import { createFileRoute } from "@tanstack/react-router";
import { StampCard } from "@/components/stamp-card";

export const Route = createFileRoute("/cannabis-card")({
  head: () => ({ meta: [{ title: "บัตรกัญชา · JAGUAR SPK" }] }),
  component: CannabisCardPage,
});

function CannabisCardPage() {
  return (
    <div className="py-6">
      <StampCard kind="cannabis" />
    </div>
  );
}

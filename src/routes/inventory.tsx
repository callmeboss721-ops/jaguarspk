import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/inventory")({
  head: () => ({ meta: [{ title: "คลังสต็อก & หม้อต้ม · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: InventoryRedirect,
});

function InventoryRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "stock" }, replace: true });
  }, [navigate]);
  return null;
}

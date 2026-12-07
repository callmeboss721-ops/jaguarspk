import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [{ title: "จัดการออเดอร์ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: OrdersRedirect,
});

function OrdersRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "orders" }, replace: true });
  }, [navigate]);
  return null;
}

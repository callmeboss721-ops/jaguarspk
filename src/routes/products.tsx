import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/products")({
  head: () => ({ meta: [{ title: "จัดการเมนู & ราคา · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: ProductsRedirect,
});

function ProductsRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "menu" }, replace: true });
  }, [navigate]);
  return null;
}

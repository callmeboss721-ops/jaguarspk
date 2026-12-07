import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "ภาพรวมร้าน · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: DashboardRedirect,
});

function DashboardRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "dash" }, replace: true });
  }, [navigate]);
  return null;
}

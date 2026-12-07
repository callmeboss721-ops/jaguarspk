import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "วิเคราะห์ยอดขาย · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: ReportsRedirect,
});

function ReportsRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "dash" }, replace: true });
  }, [navigate]);
  return null;
}

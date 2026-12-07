import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/logs")({
  head: () => ({ meta: [{ title: "บันทึกระบบ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: LogsRedirect,
});

function LogsRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "logs" }, replace: true });
  }, [navigate]);
  return null;
}

import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/customers")({
  head: () => ({ meta: [{ title: "สมาชิก & ตอกบัตร · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: CustomersRedirect,
});

function CustomersRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "stamp" }, replace: true });
  }, [navigate]);
  return null;
}

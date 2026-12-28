import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/cannabis-card")({
  beforeLoad: () => {
    throw redirect({ to: "/card", search: true, replace: true });
  },
});

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/favorites")({
  beforeLoad: () => redirect({ to: "/settings", replace: true }),
});

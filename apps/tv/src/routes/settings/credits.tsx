import { createFileRoute } from "@tanstack/react-router";
import { Section } from "../../components/section/section";
import { Discovery } from "../../modules/discovery/main";

export const Route = createFileRoute("/settings/credits")({ component: Credits });

function Credits() {
  return (
    <Section title="Credits" headingId="credits-heading">
      <Discovery.UI.Credits />
    </Section>
  );
}

import { ArrowUpIcon } from "lucide-react";
import { Button } from "../../../components/button/button";
import { focusWithoutActivation } from "./focus";

export function BackToTop() {
  return (
    <Button
      variant="ghost"
      data-nav-id="back-to-top"
      data-nav-row="page-end"
      onClick={(event) => {
        const doc = event.currentTarget.ownerDocument;
        const target =
          doc.querySelector<HTMLElement>('[data-nav-shell][aria-current="page"]') ??
          doc.querySelector<HTMLElement>('[data-nav-fallback="shell"]');
        if (target) focusWithoutActivation(target);
        doc.defaultView?.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }}
    >
      <ArrowUpIcon className="h-5 w-5" aria-hidden="true" focusable="false" />
      Go back to the top
    </Button>
  );
}

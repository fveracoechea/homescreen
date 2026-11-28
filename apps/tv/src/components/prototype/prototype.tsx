import { createContext, type ComponentChildren } from "preact";
import { useCallback, useContext, useEffect } from "preact/hooks";
import { useLocation } from "preact-iso";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { Env } from "../../env";

// Throwaway: three homepage and tab treatments on /?variant=A, B, or C.
export type PrototypeVariant = "A" | "B" | "C";

const VariantContext = createContext<PrototypeVariant | undefined>(undefined);
const names = { A: "Cinema", B: "Split feature", C: "Compact" };
const previous = { A: "C", B: "A", C: "B" } as const;
const next = { A: "B", B: "C", C: "A" } as const;
const styles = tv({
  slots: {
    bar: [
      "fixed bottom-5 left-1/2 z-50 -translate-x-1/2",
      "flex items-center gap-3 rounded-full border px-3 py-2",
      "border-[var(--color-border)] bg-[var(--color-text)]",
      "text-[var(--color-ink)] shadow-2xl",
      "text-sm sm:text-base",
    ],
    button: "flex size-10 items-center justify-center rounded-full",
    label: "min-w-40 text-center",
  },
});
const classes = styles();

export function usePrototypeVariant() {
  return useContext(VariantContext);
}

interface PrototypeFrameProps {
  children: ComponentChildren;
}

export function PrototypeFrame(props: PrototypeFrameProps) {
  const { children } = props;
  const { query, url, route, path } = useLocation();
  const key = query.variant;
  const variant =
    Env.mode === "development" && (key === "A" || key === "B" || key === "C") ? key : undefined;

  const select = useCallback(
    (value: PrototypeVariant) => {
      const target = new URL(url, "http://prototype.local");
      target.searchParams.set("variant", value);
      route(target.pathname + target.search, true);
    },
    [url, route],
  );

  useEffect(
    function bindPrototypeKeys() {
      if (!variant || path !== "/") return;
      const active = variant;

      function onKeyDown(event: KeyboardEvent) {
        const target = event.target;
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          (target instanceof Element &&
            target.closest("input, textarea, select, [contenteditable], [data-nav-id], [role=tab]"))
        )
          return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        select(event.key === "ArrowLeft" ? previous[active] : next[active]);
      }

      document.addEventListener("keydown", onKeyDown, true);
      return () => document.removeEventListener("keydown", onKeyDown, true);
    },
    [variant, path, select],
  );

  return (
    <VariantContext.Provider value={variant}>
      {children}
      {variant && path === "/" && (
        <aside aria-label="Visual prototype" class={classes.bar()}>
          <button
            type="button"
            class={classes.button()}
            aria-label="Previous prototype"
            onClick={() => select(previous[variant])}
          >
            <ArrowLeftIcon size={18} />
          </button>
          <output class={classes.label()} aria-live="polite">
            <span class="block text-xs opacity-70">Throwaway prototype</span>
            {variant} / {names[variant]}
          </output>
          <button
            type="button"
            class={classes.button()}
            aria-label="Next prototype"
            onClick={() => select(next[variant])}
          >
            <ArrowRightIcon size={18} />
          </button>
        </aside>
      )}
    </VariantContext.Provider>
  );
}

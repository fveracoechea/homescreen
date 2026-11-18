import { tv } from "tailwind-variants";

const icon = tv({ base: "h-6 w-6 shrink-0" });
const paths = {
  home: "m3 10 9-7 9 7v11h-6v-7H9v7H3Z",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  info: "M12 11v6m0-10v1m9 4a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  edit: "m15 4 5 5M4 20l5-1L21 7l-5-5L4 14Z",
} satisfies Record<string, string>;

interface IconProps {
  name: keyof typeof paths;
}

export function Icon(props: IconProps) {
  const { name } = props;
  return (
    <svg
      viewBox="0 0 24 24"
      class={icon()}
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}

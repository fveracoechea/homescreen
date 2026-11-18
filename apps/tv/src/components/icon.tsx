import { tv } from "tailwind-variants";
import {
  HomeIcon,
  SettingsIcon,
  InfoIcon,
  PencilIcon,
  ArrowLeftIcon,
  ClockIcon,
  ExternalLinkIcon,
} from "lucide-preact";

const icon = tv({ base: "h-6 w-6 shrink-0" });
const icons = {
  home: HomeIcon,
  settings: SettingsIcon,
  info: InfoIcon,
  edit: PencilIcon,
  back: ArrowLeftIcon,
  clock: ClockIcon,
  external: ExternalLinkIcon,
};

interface IconProps {
  name: keyof typeof icons;
}

export function Icon(props: IconProps) {
  const { name } = props;
  const GlyphIcon = icons[name];
  return <GlyphIcon class={icon()} strokeWidth={1.7} aria-hidden="true" focusable="false" />;
}

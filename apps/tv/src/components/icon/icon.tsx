import { tv } from "tailwind-variants";
import {
  HomeIcon,
  SettingsIcon,
  InfoIcon,
  PencilIcon,
  ArrowLeftIcon,
  ClockIcon,
  ExternalLinkIcon,
  TvIcon,
  PinIcon,
  PlusIcon,
  XIcon,
  ArrowDownIcon,
  ArrowUpIcon,
} from "lucide-react";

const icon = tv({ base: "size-6 shrink-0" });
const icons = {
  home: HomeIcon,
  settings: SettingsIcon,
  info: InfoIcon,
  edit: PencilIcon,
  back: ArrowLeftIcon,
  clock: ClockIcon,
  external: ExternalLinkIcon,
  tv: TvIcon,
  pin: PinIcon,
  plus: PlusIcon,
  close: XIcon,
  down: ArrowDownIcon,
  up: ArrowUpIcon,
};

interface IconProps {
  name: keyof typeof icons;
  className?: string;
}

export function Icon(props: IconProps) {
  const { name, className } = props;
  const GlyphIcon = icons[name];
  return (
    <GlyphIcon
      className={icon({ class: className })}
      strokeWidth={1.7}
      aria-hidden="true"
      focusable="false"
    />
  );
}

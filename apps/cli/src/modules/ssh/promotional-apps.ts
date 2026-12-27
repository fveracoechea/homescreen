import type { Redacted } from "effect";

const directory = "/var/preferences/com.webos.applicationManager";

export const promotionalListDirectories = {
  application: `${directory}/blockedAppList`,
  system: `${directory}/blockedSystemAppList`,
};

export const promotionalAppProbes = {
  promotionalInventory:
    `test "$(id -u)" = 0 || exit 46; ` +
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.applicationManager/listApps '{}'`,
  promotionalInventoryFallback:
    `test "$(id -u)" = 0 || exit 46; ` +
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.service.applicationmanager/listApps '{}'`,
  promotionalBlockLists: `
    test "$(id -u)" = 0 || exit 46
    test ! -L '${directory}' || exit 47
    for directory in ${Object.values(promotionalListDirectories).join(" ")}; do
      test ! -L "$directory" || exit 47
      test -e "$directory" || continue
      test -d "$directory" && test -r "$directory" && test -x "$directory" || exit 47
      for file in "$directory"/*.json; do
        test ! -L "$file" || exit 47
        test -e "$file" || continue
        test -f "$file" || exit 47
        printf '\\036%s\\037' "$file" && cat "$file" || exit 47
      done
    done`,
};

export interface PromotionalListEdit {
  readonly device: Redacted.Redacted<string>;
  readonly path: string;
  readonly before: string;
  readonly after: string;
}

const checkRoot = `test "$(id -u)" = 0 || exit 46; `;
const getSupportSetting = (key: "automaticUpdate" | "softwareUpdateEnable") =>
  checkRoot +
  `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
  `luna://com.webos.settingsservice/getSystemSettings '{"category":"support","keys":["${key}"]}'`;

export const updateProbes = {
  automaticUpdate: getSupportSetting("automaticUpdate"),
  softwareUpdateEnable: getSupportSetting("softwareUpdateEnable"),
  homebrewUpdateConfig:
    checkRoot +
    `exec luna-send -w 5000 -n 1 -a org.webosbrew.hbchannel ` +
    `luna://org.webosbrew.hbchannel.service/getConfiguration '{}'`,
  homebrewUpdateBoot:
    checkRoot +
    `awk '$1 == "btime" { print $2 }' /proc/stat && ` +
    `exec stat -c '%Y' /var/luna/preferences/webosbrew_block_updates`,
  localUpdateHosts:
    checkRoot +
    `exec awk '{ sub(/#.*/, ""); for (i = 2; i <= NF; i++) { name = tolower($i); sub(/\\.$/, "", name); ` +
    `if (name ~ /^(snu|su-dev|su|su-ssl)\\.lge\\.com$/) print name, $1 } }' /etc/hosts`,
} as const;

export type UpdateProbe = keyof typeof updateProbes;

const connectSdk =
  "https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/master/src/com/connectsdk/service/WebOSTVService.java";
const manufacturer = "https://help.snapone.com/sb-v4-ig/Content/Topics/IP%20Control%20Guide.htm";

export const catalogApps = [
  {
    name: "YouTube",
    appId: "youtube.leanback.v4",
    brand: "youtube",
    logo: "b3208befe349e933.svg",
    targets: [{ appId: "youtube.leanback.v4", source: connectSdk }],
  },
  {
    name: "Netflix",
    appId: "netflix",
    brand: "netflix",
    logo: "17e17c65e1a0c5df.svg",
    targets: [{ appId: "netflix", source: connectSdk }],
  },
  {
    name: "Prime Video",
    appId: "amazon",
    brand: "prime",
    logo: "6f3ed460ffe0d15b.svg",
    targets: [{ appId: "amazon", source: manufacturer }],
  },
  {
    name: "Spotify",
    appId: "spotify-beehive",
    brand: "spotify",
    logo: "e144d736072da029.svg",
    targets: [{ appId: "spotify-beehive", source: manufacturer }],
  },
  {
    name: "HBO Max",
    appId: "com.wbd.stream",
    brand: "max",
    logo: "04ab1ade343bb55c.svg",
    targets: [
      {
        appId: "com.wbd.stream",
        source: manufacturer,
      },
      {
        appId: "com.hbo.hbomax",
        source: manufacturer,
      },
    ],
  },
  {
    name: "Aurora",
    appId: "com.aurora.gamestream",
    brand: "aurora",
    logo: "380e4ac382e8bb18.png",
    targets: [
      {
        appId: "com.aurora.gamestream",
        source: "https://github.com/GuiDev1994/aurora-tv/blob/main/repo.json",
      },
    ],
  },
  {
    name: "ViX",
    appId: "vix",
    brand: "vix",
    logo: "c7810c9ffe24579f.svg",
    targets: [{ appId: "vix", source: manufacturer }],
  },
  {
    name: "Peacock",
    appId: "com.peacock.tv",
    brand: "peacock",
    logo: "f4992d17ebf11ae9.svg",
    targets: [{ appId: "com.peacock.tv", source: manufacturer }],
  },
  {
    name: "Twitch",
    appId: "twitch.adamffdev.v1",
    brand: "twitch",
    logo: "1c1164234ca6e1b0.svg",
    targets: [
      {
        appId: "twitch.adamffdev.v1",
        source: "https://repo.webosbrew.org/apps/twitch.adamffdev.v1/",
      },
      {
        appId: "com.tbsniller.smarttwitchwebostv",
        source: "https://repo.webosbrew.org/apps/com.tbsniller.smarttwitchwebostv/",
      },
    ],
  },
  {
    name: "Homebrew Channel",
    appId: "org.webosbrew.hbchannel",
    brand: undefined,
    logo: undefined,
    targets: [
      {
        appId: "org.webosbrew.hbchannel",
        source: "https://repo.webosbrew.org/apps/org.webosbrew.hbchannel/",
      },
    ],
  },
  {
    name: "LG Content Store",
    appId: "com.webos.app.discovery",
    brand: undefined,
    logo: undefined,
    targets: [
      {
        appId: "com.webos.app.discovery",
        source:
          "https://forum.webostv.developer.lge.com/t/is-it-possible-to-launch-lg-store-directly-to-the-publisher-app/325/2",
      },
    ],
  },
] as const;

export const catalogByTarget = new Map<string, (typeof catalogApps)[number]>(
  catalogApps.flatMap((app) => app.targets.map((target) => [target.appId, app] as const)),
);

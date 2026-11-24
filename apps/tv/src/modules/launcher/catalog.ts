const connectSdk =
  "https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/master/src/com/connectsdk/service/WebOSTVService.java";
const manufacturer = "https://help.snapone.com/sb-v4-ig/Content/Topics/IP%20Control%20Guide.htm";

/** Source-backed candidates, not IDs verified on the owner's C3. */
export const catalogApps = [
  {
    name: "YouTube",
    appId: "youtube.leanback.v4",
    brand: "youtube",
    mark: "YouTube",
    targets: [{ appId: "youtube.leanback.v4", source: connectSdk }],
  },
  {
    name: "Netflix",
    appId: "netflix",
    brand: "netflix",
    mark: "NETFLIX",
    targets: [{ appId: "netflix", source: connectSdk }],
  },
  {
    name: "Prime Video",
    appId: "amazon",
    brand: "prime",
    mark: "prime video",
    targets: [{ appId: "amazon", source: manufacturer }],
  },
  {
    name: "Spotify",
    appId: "spotify-beehive",
    brand: "spotify",
    mark: "Spotify",
    targets: [{ appId: "spotify-beehive", source: manufacturer }],
  },
  {
    name: "HBO Max",
    appId: "com.wbd.stream",
    brand: "max",
    mark: "HBO Max",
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
    mark: "Aurora",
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
    mark: "ViX",
    targets: [{ appId: "vix", source: manufacturer }],
  },
  {
    name: "Peacock",
    appId: "com.peacock.tv",
    brand: "peacock",
    mark: "peacock",
    targets: [{ appId: "com.peacock.tv", source: manufacturer }],
  },
  {
    name: "Twitch",
    appId: "twitch.adamffdev.v1",
    brand: "twitch",
    mark: "Twitch",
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
] as const;

export const catalogByTarget = new Map<string, (typeof catalogApps)[number]>(
  catalogApps.flatMap((app) => app.targets.map((target) => [target.appId, app] as const)),
);

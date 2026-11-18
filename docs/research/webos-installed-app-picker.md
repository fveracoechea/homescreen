# Retail webOS TV app inventory

Primary-source research captured on 2026-11-18. No TV, credentials, pairing, or household network was inspected.

## Current limit

The documented retail webOS TV web-app API cannot enumerate installed applications.
LG explicitly confirms this restriction in its [developer forum answer](https://forum.webostv.developer.lge.com/t/how-to-get-applist/8616/2).
The retail [Application Manager reference](https://webostv.developer.lge.com/develop/references/application-manager) documents `getAppLoadStatus` for an already-known app ID, not enumeration.
The [webOS metadata helpers](https://webostv.developer.lge.com/develop/references/webostvjs-webos) describe the calling app, not every installed app.

OSE `listApps` is not evidence of retail TV support.
LG [warns against that assumption](https://forum.webostv.developer.lge.com/t/denied-method-call-listapps-for-category/8572/2).
The [retail ACG guide](https://webostv.developer.lge.com/develop/guides/acg-guide) does not grant an undocumented enumeration method.

## Picker behavior

Launcher uses an explicitly labeled preview catalog and reports TV listing as unsupported.
Its entries are illustrative shortcuts, not claims about installed applications.
Saved names, IDs, and order remain unchanged until an explicit edit.
Unknown pins remain visible, even when no inventory can be read.
The normalized injected read boundary accepts bounded, unique names and IDs through Zod. No production adapter invokes it.
No app is launched, no TV request is sent, and no new server capability is enabled.

Cross-app icon access is unverified. [Retail metadata](https://webostv.developer.lge.com/develop/references/appinfo-json) defines icons relative to the owning app.
The picker uses a local icon fallback and accepts no arbitrary image URL or filesystem path.

## Possible later work

LG's Connect SDK [maps a companion app-list read](https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/2f7ebbc7eb909321ff41b2c6bcdf6b0881427579/src/com/connectsdk/service/WebOSTVService.java#L642-L682) to SSAP.
Its [service reference](https://connectsdk.com/en/latest/apis-and/and-webostvservice.html) classifies installed-app reading as protected.
This is a companion interface, not a public permission for an ordinary retail TV web app.
Pairing, minimum permissions, C3 firmware compatibility, revocation, and icon access need owner-approved physical verification.
An approved adapter would also need scoped Preact Query reads, cancellation, strict validation, and an authenticated bounded transport.
No discovery, pairing, privileged Luna calls, SSAP transport, or native helper is authorized by this feature.

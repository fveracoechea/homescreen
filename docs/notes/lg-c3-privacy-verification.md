# LG C3 privacy profile

Use the [conservative privacy TV Profile](../../apps/cli/examples/conservative-privacy.json) to
preview nine settings from the [pinned lg-debloat allowlist][upstream]. The example has no TV
identifiers or credentials. Omit a group to leave its settings unmanaged.

| TV Profile field     | Native settings                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `promotions`         | `general/homePromotion`, `general/adCookie`, `general/welcomeFeature`, `general/sportsAlarm`, `option/livePromotion`, `option/webOSPromotionVideo`, `option/promotionStreamer` |
| `recommendations`    | `other/contentRecommendation`                                                                                                                                                  |
| `contentRecognition` | `option/livePlus`                                                                                                                                                              |
| `handsFreeVoice`     | Unsupported until a separate hands-free control is verified                                                                                                                    |

`homePromotion` and `adCookie` can override the promotions group or be set on their own.
`livePlus` can similarly override `contentRecognition`. For a profile that previously used
`promotions` to target Home Promotion alone, use `homePromotion` to keep that scope.
Each native setting has its own Plan row and, when changed, its own Recovery Journal entry.
The CLI recognizes only the exact native string values `on` and `off`.

On an authorized TV, `homescreen plan --profile apps/cli/examples/conservative-privacy.json` and
`homescreen status` are read-only on the device. `homescreen restore --dry-run` previews recovery.
Production setting writes are refused by default. For an owner-approved rehearsal, review a fresh
Plan and pass `--authorize-native-writes "$APPROVED_TV_FINGERPRINT"` to `apply` or `restore`, using
the independently verified OpenSSH host fingerprint. Authorization cannot expose a setter for
hands-free voice. Simulated CLI tests cover `apply`, Drift detection and restoration of the first
originals.

## Voice fallback and physical check

Leave combined voice controls and user agreements unchanged. If webOS exposes a clearly separate
hands-free activation switch, the owner can turn it off in LG Settings while keeping microphone
input enabled. If the controls are combined or their meaning is unclear, keep the existing setting.
Intentional dictation may still use network speech processing.

During the approved hardware window, capture the pre-change Plan and record the native voice
settings. Test deliberate input by pressing the Magic Remote microphone button and dictating a
short TV search. Then say the usual hands-free wake phrase without touching the remote and check
that the TV does not activate when the separate switch is off. Repeat both checks after reboot.
If hands-free activation cannot be disabled separately, record the observed limitation and preserve
dictation. These hardware checks are pending.

[upstream]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/lg-debloat.py#L71-L81

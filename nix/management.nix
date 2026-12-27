homescreen:
{
  config,
  lib,
  pkgs,
  ...
}:
let
  inherit (lib) mkOption types;
  cfg = config.services.homescreen;
  inherit (cfg.tv) host profile;
  identity = "homescreen-manager";
  dataRoot = toString cfg.dataRoot;
  home = "${dataRoot}/operator";
  profilePath = "homescreen/tv-profile.json";
  cli = homescreen.packages.${pkgs.stdenv.hostPlatform.system}.cli;
  preference =
    valueType:
    types.either valueType (
      types.submodule {
        options = {
          value = mkOption {
            type = valueType;
            description = "Desired value.";
          };
          required = mkOption {
            type = types.bool;
            description = "Whether lack of device support should block application.";
          };
        };
      }
    );
  optional =
    type: description:
    mkOption {
      type = types.nullOr type;
      default = null;
      inherit description;
    };
  optionalPreference = optional (preference types.bool);
  optionalDisablePreload = optional (preference (types.enum [ false ]));
  optionalSection = options: optional (types.submodule { inherit options; });
  omitUnmanaged = lib.filterAttrs (_: value: value != null);
  profileJson = {
    inherit (profile) version;
  }
  // lib.mapAttrs (_: omitUnmanaged) (omitUnmanaged (builtins.removeAttrs profile [ "version" ]));
  command = pkgs.writeShellScriptBin "homescreen" ''
    export HOMESCREEN_STATE_ROOT=${lib.escapeShellArg dataRoot}
    export HOMESCREEN_TV_PROFILE=/etc/${profilePath}
    ${lib.optionalString (host != null) ''
      export HOMESCREEN_TV_HOST=${lib.escapeShellArg host}
    ''}
    umask 077
    exec ${lib.getExe cli} "$@"
  '';
in
{
  options.services.homescreen = {
    cli = {
      enable = lib.mkEnableOption "Homescreen TV management and private state";
      installGlobal = mkOption {
        type = types.bool;
        default = true;
        description = "Install the Homescreen CLI on the system PATH when TV management is enabled.";
      };
    };
    tv = {
      host = mkOption {
        type = types.nullOr (types.strMatching "[a-zA-Z0-9][a-zA-Z0-9._-]{0,252}");
        default = null;
        example = "lg-c3";
        description = "Default OpenSSH host alias or hostname for management commands. Provision credentials separately.";
      };
      profile = mkOption {
        type = types.submodule {
          options = {
            version = mkOption {
              type = types.enum [ 1 ];
              default = 1;
              description = "TV Profile schema version.";
            };
            enforcement = optionalSection {
              afterBoot = mkOption {
                type = types.enum [
                  "manual"
                  "deferred"
                ];
                description = "Requested startup policy. Deferred enforcement falls back to explicit apply without validated hardware evidence.";
              };
            } "Optional startup policy staged as part of the TV Profile.";
            applications = optionalSection {
              hidePromotionalApps = optionalPreference "Hide or unhide allowlisted promotional apps in supported regional block lists.";
            } "Managed application block-list membership. Omitted preferences are unmanaged.";
            privacy = optionalSection {
              promotions = optionalPreference "Home and live promotions, advertising cookies, Welcome and Sports Alert.";
              recommendations = optionalPreference "Content recommendations.";
              contentRecognition = optionalPreference "Viewing recognition (Live Plus).";
              handsFreeVoice = optionalPreference "Manage hands-free activation only if separate from microphone dictation.";
              homePromotion = optionalPreference "Manage Home Promotion independently of the promotions group.";
              adCookie = optionalPreference "Manage advertising cookies independently of the promotions group.";
              livePlus = optionalPreference "Manage Live Plus independently of contentRecognition.";
            } "Managed privacy settings. Omitted preferences are unmanaged.";
            preloading = optionalSection {
              browser = optionalDisablePreload "Disable Browser preloading.";
              assistant = optionalDisablePreload "Disable Google Assistant preloading.";
              tips = optionalDisablePreload "Disable Tips preloading.";
            } "Managed preload policies. Omitted preferences are unmanaged; enabling preload is not supported.";
            updates = optionalSection {
              firmware = optional types.bool "Allow automatic firmware updates. Omit to leave update settings unmanaged.";
            } "Managed TV-local update settings.";
          };
        };
        default = { };
        description = "Desired TV Profile staged as JSON. Changes require an explicit CLI command.";
      };
    };
  };
  config = lib.mkIf (cfg.enable && cfg.cli.enable) {
    users.groups.${identity} = { };
    users.users.${identity} = {
      isSystemUser = true;
      group = identity;
      inherit home;
    };
    systemd.tmpfiles.settings.homescreen =
      lib.genAttrs
        [
          home
          "${dataRoot}/recovery"
          "${dataRoot}/backups"
          "${dataRoot}/snapshots"
        ]
        (_: {
          d = {
            user = identity;
            group = identity;
            mode = "0700";
          };
        });
    environment.etc.${profilePath}.text = builtins.toJSON profileJson;
    environment.systemPackages = lib.optional cfg.cli.installGlobal command;
  };
}

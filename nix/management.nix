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
  preference = types.either types.bool (
    types.submodule {
      options = {
        value = mkOption {
          type = types.bool;
          description = "Desired value.";
        };
        required = mkOption {
          type = types.bool;
          description = "Whether lack of device support should block application.";
        };
      };
    }
  );
  optionalPreference =
    description:
    mkOption {
      type = types.nullOr preference;
      default = null;
      inherit description;
    };
  profileJson = {
    inherit (profile) version;
  }
  // lib.optionalAttrs (profile.enforcement != null) {
    inherit (profile) enforcement;
  }
  // lib.optionalAttrs (profile.privacy != null) {
    privacy = lib.filterAttrs (_: value: value != null) profile.privacy;
  };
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
    cli.enable = lib.mkEnableOption "the Homescreen management CLI and private state";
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
            enforcement = mkOption {
              type = types.nullOr (
                types.submodule {
                  options.afterBoot = mkOption {
                    type = types.enum [
                      "manual"
                      "deferred"
                    ];
                    description = "Requested startup policy. Deferred enforcement falls back to explicit apply without validated hardware evidence.";
                  };
                }
              );
              default = null;
              description = "Optional startup policy staged as part of the TV Profile.";
            };
            privacy = mkOption {
              type = types.nullOr (
                types.submodule {
                  options = {
                    promotions = optionalPreference "Home Promotion preference.";
                    adCookie = optionalPreference "Advertising cookies preference.";
                    livePlus = optionalPreference "Live Plus preference.";
                  };
                }
              );
              default = null;
              description = "Managed privacy settings. Omitted preferences are unmanaged.";
            };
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
    environment.systemPackages = [ command ];
  };
}

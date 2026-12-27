homescreen:
{
  config,
  lib,
  pkgs,
  utils,
  ...
}:
let
  cfg = config.services.homescreen;
  inherit (cfg) caddy;
  server = homescreen.packages.${pkgs.stdenv.hostPlatform.system}.app-server;
  dataRoot = toString cfg.dataRoot;
  environmentFile = toString cfg.server.environmentFile;
  runtimePath = lib.types.addCheck lib.types.externalPath (
    path: builtins.match "/[a-zA-Z0-9._/-]+" (toString path) != null
  );
  upstreamHost =
    {
      "0.0.0.0" = "127.0.0.1";
      "::" = "::1";
    }
    .${cfg.server.host} or cfg.server.host;
  upstream = "${
    if lib.hasInfix ":" upstreamHost then "[${upstreamHost}]" else upstreamHost
  }:${toString cfg.server.port}";
in
{
  imports = [ (import ./management.nix homescreen) ];

  options.services.homescreen = {
    enable = lib.mkEnableOption "the Homescreen media API";

    dataRoot = lib.mkOption {
      type = runtimePath;
      default = "/var/lib/homescreen";
      description = "Dedicated root-owned directory for persistent Homescreen deployment data.";
    };

    server = {
      host = lib.mkOption {
        type = lib.types.strMatching "[a-zA-Z0-9.:-]+";
        default = "127.0.0.1";
        description = "Media API bind address. Specify IPv6 addresses without brackets.";
      };

      port = lib.mkOption {
        type = lib.types.ints.between 1 65535;
        default = 3002;
        description = "Media API TCP port.";
      };

      environmentFile = lib.mkOption {
        type = runtimePath;
        default = "${dataRoot}/homescreen.env";
        defaultText = lib.literalExpression ''"''${config.services.homescreen.dataRoot}/homescreen.env"'';
        description = "Runtime path to the private systemd environment file for the media API.";
      };
    };

    caddy = {
      enable = lib.mkEnableOption "a restricted Homescreen virtual host in the existing Caddy service";

      domain = lib.mkOption {
        type = lib.types.nullOr (lib.types.strMatching "[a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)*");
        default = null;
        example = "homescreen.example.com";
        description = "DNS name for the Homescreen virtual host when Caddy integration is enabled.";
      };

      allowedNetworks = lib.mkOption {
        type = lib.types.listOf (lib.types.strMatching "[0-9a-fA-F:.]+(/[0-9]+)?");
        default = [ ];
        example = [ "10.0.0.0/24" ];
        description = "Client IP addresses or CIDR networks allowed to reach Homescreen. An empty list denies all requests.";
      };

      certificateFile = lib.mkOption {
        type = lib.types.nullOr runtimePath;
        default = null;
        description = "Runtime path to the certificate chain readable by Caddy.";
      };

      keyFile = lib.mkOption {
        type = lib.types.nullOr runtimePath;
        default = null;
        description = "Runtime path to the private key readable by Caddy.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    systemd.tmpfiles.settings.homescreen.${dataRoot}.d = {
      user = "root";
      group = if cfg.cli.enable then "homescreen-manager" else "root";
      mode = if cfg.cli.enable then "0710" else "0700";
    };

    systemd.services.homescreen = {
      description = "Homescreen media API";
      wantedBy = [ "multi-user.target" ];
      wants = [ "network-online.target" ];
      after = [
        "network-online.target"
        "systemd-tmpfiles-setup.service"
      ];

      serviceConfig = {
        ExecStart = utils.escapeSystemdExecArgs [
          (lib.getExe' pkgs.coreutils "env")
          "MEDIA_HOST=${cfg.server.host}"
          "MEDIA_PORT=${toString cfg.server.port}"
          (lib.getExe server)
        ];
        EnvironmentFile = environmentFile;
        DynamicUser = true;
        Restart = "on-failure";
        RestartSec = 5;
        NoNewPrivileges = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ProtectHome = true;
        ProtectSystem = "strict";
        RestrictSUIDSGID = true;
        UMask = "0077";
        InaccessiblePaths = [
          "-${dataRoot}"
          "-${environmentFile}"
        ];
      };
    };

    assertions = lib.optionals caddy.enable [
      {
        assertion = config.services.caddy.enable;
        message = "services.homescreen.caddy requires an existing services.caddy.enable = true configuration.";
      }
      {
        assertion = caddy.domain != null;
        message = "services.homescreen.caddy.domain must be set when the Caddy integration is enabled.";
      }
      {
        assertion = (caddy.certificateFile == null) == (caddy.keyFile == null);
        message = "Set both services.homescreen.caddy.certificateFile and keyFile, or leave both unset.";
      }
    ];

    services.caddy.virtualHosts = lib.mkIf (caddy.enable && caddy.domain != null) {
      ${caddy.domain}.extraConfig = ''
        ${lib.optionalString (caddy.certificateFile != null && caddy.keyFile != null) ''
          tls ${toString caddy.certificateFile} ${toString caddy.keyFile}
        ''}
        ${lib.optionalString (caddy.allowedNetworks != [ ]) ''
          @homescreenLan remote_ip ${lib.concatStringsSep " " caddy.allowedNetworks}
          handle @homescreenLan {
            reverse_proxy ${upstream}
          }
        ''}
        handle {
          respond 403
        }
      '';
    };
  };
}

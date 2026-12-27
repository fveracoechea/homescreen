{
  homescreen,
  nixpkgs,
  pkgs,
}:
let
  consumer =
    module: settings:
    (nixpkgs.lib.nixosSystem {
      system = pkgs.stdenv.hostPlatform.system;
      modules = [
        module
        { system.stateVersion = "26.05"; }
        settings
      ];
    }).config;
  disabled = consumer homescreen.nixosModules.default {
    services.homescreen.caddy.enable = true;
    services.homescreen.cli.enable = true;
  };
  minimal = consumer homescreen.nixosModules.default { services.homescreen.enable = true; };
  unit = minimal.systemd.services.homescreen;
  configured = consumer homescreen.nixosModules.homescreen {
    services.caddy.enable = true;
    services.homescreen = {
      enable = true;
      dataRoot = "/srv/homescreen";
      server = {
        host = "::";
        port = 4100;
      };
      caddy = {
        enable = true;
        domain = "media.example.com";
      };
    };
  };
  configuredSite = configured.services.caddy.virtualHosts."media.example.com";
  management = consumer homescreen.nixosModules.default {
    services.homescreen = {
      enable = true;
      cli.enable = true;
      tv = {
        host = "offline.example.test";
        profile.enforcement.afterBoot = "deferred";
        profile.privacy = {
          promotions = false;
          livePlus = {
            value = false;
            required = true;
          };
        };
      };
    };
  };
  invalid = consumer homescreen.nixosModules.default {
    services.homescreen.tv.profile.privacy.promotions = "false";
    services.homescreen.tv.profile.enforcement.afterBoot = "continuous";
  };
in
assert !(disabled.systemd.services ? homescreen);
assert !(disabled.systemd.tmpfiles.settings ? homescreen);
assert disabled.services.caddy.virtualHosts == { };
assert !(disabled.users.users ? homescreen-manager);
assert !(minimal.users.users ? homescreen-manager);
assert !(minimal.environment.etc ? "homescreen/tv-profile.json");
assert minimal.services.homescreen.server.host == "127.0.0.1";
assert minimal.services.homescreen.server.port == 3002;
assert unit.wantedBy == [ "multi-user.target" ];
assert unit.serviceConfig.EnvironmentFile == "/var/lib/homescreen/homescreen.env";
assert unit.serviceConfig.DynamicUser;
assert unit.serviceConfig.Restart == "on-failure";
assert unit.serviceConfig.RestartSec == 5;
assert !(builtins.elem 3002 minimal.networking.firewall.allowedTCPPorts);
assert minimal.services.caddy.virtualHosts == { };
assert
  configured.systemd.services.homescreen.serviceConfig.EnvironmentFile
  == "/srv/homescreen/homescreen.env";
assert configured.systemd.tmpfiles.settings.homescreen."/srv/homescreen".d.mode == "0700";
assert !(builtins.elem 4100 configured.networking.firewall.allowedTCPPorts);
assert nixpkgs.lib.hasInfix "respond 403" configuredSite.extraConfig;
assert !(nixpkgs.lib.hasInfix "reverse_proxy" configuredSite.extraConfig);
assert management.users.users.homescreen-manager.isSystemUser;
assert !(management.systemd.services ? homescreen-manager);
assert management.systemd.tmpfiles.settings.homescreen."/var/lib/homescreen".d.mode == "0710";
assert
  builtins.fromJSON management.environment.etc."homescreen/tv-profile.json".text == {
    version = 1;
    enforcement.afterBoot = "deferred";
    privacy = {
      promotions = false;
      livePlus = {
        value = false;
        required = true;
      };
    };
  };
assert !(builtins.tryEval invalid.services.homescreen.tv.profile.privacy.promotions).success;
assert !(builtins.tryEval invalid.services.homescreen.tv.profile.enforcement.afterBoot).success;
pkgs.runCommand "homescreen-module-eval" { } "touch $out"

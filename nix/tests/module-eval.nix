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
in
assert !(disabled.systemd.services ? homescreen);
assert !(disabled.systemd.tmpfiles.settings ? homescreen);
assert disabled.services.caddy.virtualHosts == { };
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
pkgs.runCommand "homescreen-module-eval" { } "touch $out"

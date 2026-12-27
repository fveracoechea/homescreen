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
  managementConsumer =
    {
      profile,
      cli ? { },
    }:
    consumer homescreen.nixosModules.default {
      services.homescreen = {
        enable = true;
        cli = {
          enable = true;
        }
        // cli;
        tv = {
          host = "offline.example.test";
          inherit profile;
        };
      };
    };
  generatedJson = config: config.environment.etc."homescreen/tv-profile.json".text;
  generatedProfile =
    profile:
    builtins.fromJSON (
      generatedJson (managementConsumer {
        inherit profile;
      })
    );
  invalidProfile =
    profile:
    !(builtins.tryEval (
      generatedJson (managementConsumer {
        inherit profile;
      })
    )).success;
  fullProfile = {
    version = 1;
    enforcement.afterBoot = "deferred";
    applications.hidePromotionalApps = {
      value = true;
      required = false;
    };
    privacy = {
      promotions = false;
      recommendations = true;
      contentRecognition = false;
      handsFreeVoice = {
        value = false;
        required = false;
      };
      homePromotion = true;
      adCookie = false;
      livePlus = {
        value = false;
        required = true;
      };
    };
    preloading = {
      browser = false;
      assistant = {
        value = false;
        required = false;
      };
      tips = {
        value = false;
        required = true;
      };
    };
    updates.firmware = false;
  };
  management = managementConsumer { profile = fullProfile; };
  managementWithoutGlobalCli = managementConsumer {
    profile = fullProfile;
    cli.installGlobal = false;
  };
  hasGlobalCli =
    config:
    builtins.any (
      package: nixpkgs.lib.getName package == "homescreen"
    ) config.environment.systemPackages;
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
assert hasGlobalCli management;
assert !(hasGlobalCli managementWithoutGlobalCli);
assert generatedJson managementWithoutGlobalCli == generatedJson management;
assert managementWithoutGlobalCli.users.users.homescreen-manager.isSystemUser;
assert
  managementWithoutGlobalCli.systemd.services.homescreen.serviceConfig.ExecStart
  == management.systemd.services.homescreen.serviceConfig.ExecStart;
assert generatedProfile fullProfile == fullProfile;
assert generatedProfile { } == { version = 1; };
assert
  generatedProfile {
    applications.hidePromotionalApps = false;
    privacy.promotions = null;
    preloading.browser = false;
    updates.firmware = null;
    enforcement.afterBoot = "manual";
  } == {
    version = 1;
    applications.hidePromotionalApps = false;
    privacy = { };
    preloading.browser = false;
    updates = { };
    enforcement.afterBoot = "manual";
  };
assert invalidProfile { version = 2; };
assert invalidProfile { privacy.promotions = "false"; };
assert invalidProfile {
  privacy.promotions = {
    value = false;
  };
};
assert invalidProfile {
  applications.hidePromotionalApps = {
    required = true;
  };
};
assert invalidProfile { preloading.browser = true; };
assert invalidProfile {
  preloading.assistant = {
    value = true;
    required = false;
  };
};
assert invalidProfile {
  updates.firmware = {
    value = false;
    required = true;
  };
};
assert invalidProfile { enforcement.afterBoot = "continuous"; };
assert invalidProfile { application.hidePromotionalApps = true; };
assert invalidProfile { privacy.livePromotion = false; };
assert invalidProfile {
  preloading.tips = {
    value = false;
    required = true;
    extra = false;
  };
};
pkgs.runCommand "homescreen-module-eval" { } "touch $out"

{
  description = "Homescreen server and LG webOS TV packages";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs =
    { self, nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs {
        inherit system;
        config.allowUnfree = false;
      };
      builds = import ./nix/packages.nix { inherit pkgs; };
    in
    {
      nixosModules.default = self.nixosModules.homescreen;
      nixosModules.homescreen = import ./nix/homescreen.nix self;
      checks.${system} = {
        nixos-module = import ./nix/tests/module-eval.nix {
          inherit nixpkgs pkgs;
          homescreen = self;
        };
        nixos-service = pkgs.testers.runNixOSTest (
          import ./nix/tests/media-service.nix { inherit (self.nixosModules) homescreen; }
        );
        nixos-management = pkgs.testers.runNixOSTest (
          import ./nix/tests/management.nix { inherit (self.nixosModules) homescreen; }
        );
        standalone-cli = pkgs.testers.runNixOSTest (
          import ./nix/tests/standalone-cli.nix { inherit (self.packages.${system}) cli; }
        );
      };
      packages.${system} = {
        inherit (builds) app-server cli tv-ipk;
        default = builds.app-server;
      };
      devShells.${system}.default = pkgs.mkShellNoCC {
        BUN_CHROME_PATH = "${pkgs.chromium}/bin/chromium";
        packages = [
          builds.bun
          pkgs.ares-cli
          pkgs.chromium
          pkgs.dbus
          pkgs.imagemagick
          pkgs.nssTools
          pkgs.openssl
        ];
      };
    };
}

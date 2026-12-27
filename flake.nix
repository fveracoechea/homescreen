{
  description = "Homescreen server and LG webOS TV packages";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs =
    { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs {
        inherit system;
        config.allowUnfree = false;
      };
      builds = import ./nix/packages.nix { inherit pkgs; };
    in
    {
      packages.${system} = {
        inherit (builds) app-server tv-ipk;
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

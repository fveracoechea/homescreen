{
  description = "Homescreen server and LG webOS TV packages";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/044bfe75bfe4c7bbe043dc17b5e42ea823b84a09";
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
          builds.aresCli
          pkgs.chromium
          pkgs.dbus
          pkgs.nssTools
          pkgs.openssl
        ];
      };
    };
}

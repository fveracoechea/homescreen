{
  description = "Linux desktop browser checks; Bun remains pinned by package.json";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/044bfe75bfe4c7bbe043dc17b5e42ea823b84a09";
  outputs =
    { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs {
        inherit system;
        config.allowUnfree = false;
      };
    in
    {
      devShells.${system}.default = pkgs.mkShellNoCC {
        BUN_CHROME_PATH = "${pkgs.chromium}/bin/chromium";
        packages = [
          pkgs.chromium
          pkgs.dbus
          pkgs.nssTools
          pkgs.openssl
        ];
      };
    };
}

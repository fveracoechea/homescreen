{ pkgs }:
let
  inherit (pkgs) lib;
  root = ../.;
  manifests = lib.fileset.unions [
    ../package.json
    ../bun.lock
    ../bunfig.toml
    ../apps/server/package.json
    ../apps/tv/package.json
    ../packages/contracts/package.json
    ../packages/tooling/package.json
    ../packages/tsconfig/package.json
  ];
  bunVersion = (builtins.fromJSON (builtins.readFile ../package.json)).engines.bun;
  bun = pkgs.bun.overrideAttrs {
    version = bunVersion;
    src = pkgs.fetchurl {
      url = "https://github.com/oven-sh/bun/releases/download/bun-v${bunVersion}/bun-linux-x64.zip";
      hash = "sha256-v4zL+ysLgBWeD5ptFcVTF63YB3U028YTCj7bUvzLOVw=";
    };
  };
  aresCli = pkgs.ares-cli.overrideAttrs (previous: {
    postPatch = (previous.postPatch or "") + ''
      # CLI 3.2.4 calls rimraf 6 with the removed callback API.
      substituteInPlace lib/package.js \
        --replace-fail "rimraf = require('rimraf')," \
        "rimraf = (directory, callback) => fs.rm(directory, { recursive: true, force: true }, callback),"
    '';
  });
  dependencies = pkgs.stdenvNoCC.mkDerivation {
    pname = "homescreen-dependencies";
    version = "0";
    src = lib.fileset.toSource {
      inherit root;
      fileset = manifests;
    };
    nativeBuildInputs = [ bun ];
    dontConfigure = true;
    dontFixup = true;
    buildPhase = ''
      export HOME="$TMPDIR/home"
      mkdir -p "$HOME"
      bun --no-env-file install --frozen-lockfile --ignore-scripts
    '';
    installPhase = ''
      mkdir -p "$out"
      find . -type d -name node_modules -prune -exec cp -a --parents {} "$out" \;
    '';
    outputHashMode = "recursive";
    outputHashAlgo = "sha256";
    outputHash = "sha256-j+NRC6B5uJmGkNyjxPO4vG028yhWYh04SGBTZZXx0JU=";
  };
  src = lib.fileset.toSource {
    inherit root;
    fileset = lib.fileset.unions [
      manifests
      ../apps/server/src
      ../apps/tv/src
      ../apps/tv/public
      ../apps/tv/webos
      ../apps/tv/index.html
      ../packages/contracts/src
      ../packages/tooling/src/build
    ];
  };
  common = {
    inherit src;
    nativeBuildInputs = [ bun ];
    dontConfigure = true;
    postUnpack = ''
      cp -a ${dependencies}/. "$sourceRoot/"
      chmod -R u+w "$sourceRoot"
    '';
    preBuild = ''
      export HOME="$TMPDIR/home"
      mkdir -p "$HOME"
    '';
    meta.platforms = [ "x86_64-linux" ];
  };
in
{
  inherit bun dependencies aresCli;
  app-server = pkgs.stdenvNoCC.mkDerivation (
    common
    // {
      pname = "homescreen-app-server";
      version = "0.1.0";
      nativeBuildInputs = common.nativeBuildInputs ++ [ pkgs.makeWrapper ];
      buildPhase = ''
        runHook preBuild
        bun --no-env-file build apps/server/src/main.ts --target=bun --format=esm --outfile=app-server.mjs
        runHook postBuild
      '';
      installPhase = ''
        install -Dm644 app-server.mjs "$out/lib/app-server.mjs"
        makeWrapper ${bun}/bin/bun "$out/bin/app-server" \
          --add-flags "--no-env-file --no-install $out/lib/app-server.mjs"
      '';
      meta = common.meta // {
        mainProgram = "app-server";
      };
    }
  );
  tv-ipk = lib.makeOverridable (
    {
      apiUrl ? "https://homescreen.veracoechea.com",
    }:
    pkgs.stdenvNoCC.mkDerivation (
      common
      // {
        pname = "homescreen-tv-ipk";
        version = (builtins.fromJSON (builtins.readFile ../apps/tv/webos/appinfo.json)).version;
        nativeBuildInputs = common.nativeBuildInputs ++ [ aresCli ];
        TV_API_URL = apiUrl;
        TV_OUT_DIR = "tv-package";
        buildPhase = ''
          runHook preBuild
          bun --no-env-file packages/tooling/src/build/build.ts --production
          rm tv-package/metafile.json
          ares-package --no-minify tv-package --outdir ipk
          runHook postBuild
        '';
        installPhase = ''
          mkdir -p "$out"
          cp ipk/*.ipk "$out/"
        '';
        dontFixup = true;
      }
    )
  ) { };
}

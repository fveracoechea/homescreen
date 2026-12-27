{ homescreen }:
{
  name = "homescreen-media-service";

  nodes.machine =
    { lib, pkgs, ... }:
    {
      imports = [ homescreen ];
      environment.systemPackages = [
        pkgs.curl
        pkgs.openssl
      ];
      services.caddy.enable = true;
      systemd.services.caddy.wantedBy = lib.mkForce [ ];

      services.homescreen = {
        enable = true;
        dataRoot = "/var/lib/test-homescreen";
        server = {
          host = "127.0.0.2";
          port = 4123;
          environmentFile = "/run/test-homescreen.env";
        };
        caddy = {
          enable = true;
          domain = "media.example.test";
          allowedNetworks = [ "127.0.0.1/32" ];
          certificateFile = "/run/test-homescreen-tls/cert.pem";
          keyFile = "/run/test-homescreen-tls/key.pem";
        };
      };

      systemd.services.homescreen = {
        wantedBy = lib.mkForce [ ];
        postStart = ''
          test "$(id -u)" != 0
          test "$TMDB_API_ACCESS_TOKEN" = fixture-token
          test ! -r /run/test-homescreen.env
          test ! -r /var/lib/test-homescreen
          test ! -w /etc
        '';
      };
    };

  testScript = ''
    machine.wait_for_unit("multi-user.target")
    machine.succeed("test \"$(stat -c %a:%U:%G /var/lib/test-homescreen)\" = 700:root:root")
    machine.succeed(
        "umask 077; printf 'TMDB_API_ACCESS_TOKEN=fixture-token\\nMEDIA_HOST=0.0.0.0\\nMEDIA_PORT=3002\\n' > /run/test-homescreen.env",
        "systemctl start homescreen.service",
    )

    wallpaper = "/wallpapers/84eae58f2896cce9.webp"
    media_url = "http://127.0.0.2:4123" + wallpaper
    machine.wait_until_succeeds(
        f"curl --fail --silent --dump-header - --output /dev/null {media_url} | grep -qi '^Content-Type: image/webp'"
    )
    machine.fail(f"curl --connect-timeout 1 --fail http://127.0.0.1:4123{wallpaper}")
    machine.fail(f"curl --connect-timeout 1 --fail http://127.0.0.2:3002{wallpaper}")

    pid = machine.succeed("systemctl show --property MainPID --value homescreen.service").strip()
    machine.succeed(f"kill -KILL {pid}")
    machine.wait_until_succeeds(
        f"test \"$(systemctl show --property MainPID --value homescreen.service)\" != {pid} && "
        f"curl --fail --silent --output /dev/null {media_url}"
    )

    machine.succeed(
        "install -d -m 0750 -g caddy /run/test-homescreen-tls",
        "openssl req -x509 -newkey rsa:2048 -noenc -days 1 "
        "-subj /CN=media.example.test -addext subjectAltName=DNS:media.example.test "
        "-keyout /run/test-homescreen-tls/key.pem -out /run/test-homescreen-tls/cert.pem",
        "chgrp caddy /run/test-homescreen-tls/key.pem",
        "chmod 0640 /run/test-homescreen-tls/key.pem",
        "systemctl start caddy.service",
    )

    proxy_curl = (
        "curl --silent --show-error --output /dev/null --write-out '%{http_code}' "
        "--cacert /run/test-homescreen-tls/cert.pem --resolve media.example.test:443:127.0.0.1"
    )
    proxy_url = "https://media.example.test" + wallpaper
    machine.wait_until_succeeds(f"test \"$({proxy_curl} --interface 127.0.0.1 {proxy_url})\" = 200")
    machine.succeed(
        f"test \"$({proxy_curl} --interface 127.0.0.3 "
        f"-H 'X-Forwarded-For: 127.0.0.1' {proxy_url})\" = 403"
    )
  '';
}

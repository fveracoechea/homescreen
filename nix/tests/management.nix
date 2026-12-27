{ homescreen }:
{
  name = "homescreen-management";

  nodes.machine =
    { lib, pkgs, ... }:
    {
      imports = [ homescreen ];
      environment.systemPackages = [
        pkgs.jq
        pkgs.nftables
      ];
      services.homescreen = {
        enable = true;
        cli.enable = true;
        tv = {
          host = "127.0.0.2";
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

      specialisation.unmanaged.configuration.services.homescreen.tv.profile.privacy = lib.mkForce null;
      specialisation.unmanaged.configuration.services.homescreen.tv.profile.enforcement =
        lib.mkForce null;

      systemd.services.homescreen = {
        wantedBy = lib.mkForce [ ];
        postStart = ''
          test "$(id -u)" != "$(id -u homescreen-manager)"
          test "$TMDB_API_ACCESS_TOKEN" = fixture-token
          test ! -r /var/lib/homescreen/homescreen.env
          test ! -x /var/lib/homescreen/recovery
          test ! -x /var/lib/homescreen/backups
          test ! -x /var/lib/homescreen/snapshots
          test ! -x /var/lib/homescreen/operator
        '';
      };
    };

  testScript = ''
    machine.wait_for_unit("multi-user.target")
    state = "/var/lib/homescreen"
    profile = "/etc/homescreen/tv-profile.json"
    manager = "runuser -u homescreen-manager --"
    machine.succeed(
        f"test \"$(stat -c %a:%U:%G {state})\" = 710:root:homescreen-manager",
        f"umask 077; printf 'TMDB_API_ACCESS_TOKEN=fixture-token\\n' > {state}/homescreen.env",
        "systemctl start homescreen.service",
        f"{manager} test -x {state}",
    )
    machine.fail(
        f"{manager} test -r {state}",
        f"{manager} test -w {state}",
        f"{manager} cat {state}/homescreen.env",
    )

    files = ["recovery/recovery.json", "backups/original.json", "snapshots/baseline.json"]
    for file in files:
        machine.succeed(
            f"{manager} sh -c 'umask 077; printf fixture > {state}/{file}'",
            f"test \"$(stat -c %a:%U {state}/{file})\" = 600:homescreen-manager",
        )
        for user in ["homescreen", "nobody"]:
            machine.fail(
                f"runuser -u {user} -- cat {state}/{file}",
                f"runuser -u {user} -- touch {state}/{file}",
            )
    machine.succeed("sha256sum " + " ".join(f"{state}/{file}" for file in files) + " > /tmp/before")

    first_profile = '{"version":1,"enforcement":{"afterBoot":"deferred"},"privacy":{"promotions":false,"livePlus":{"value":false,"required":true}}}'
    machine.succeed(
        f"printf '%s' '{first_profile}' > /tmp/standalone.json",
        f"jq -e --slurpfile standalone /tmp/standalone.json '. == $standalone[0]' {profile}",
    )
    machine.fail(
        f"{manager} homescreen doctor --json > /tmp/doctor.json",
        f"{manager} homescreen plan --json > /tmp/generated.json",
        f"{manager} homescreen plan --profile /tmp/standalone.json --json > /tmp/standalone-result.json",
        f"{manager} homescreen plan --profile /dev/null --json > /tmp/invalid.json",
    )
    machine.succeed(
        "jq -e -s 'map(.error) == [\"unreachable\", \"unreachable\"]' /tmp/doctor.json /tmp/generated.json",
        "cmp /tmp/generated.json /tmp/standalone-result.json",
        "jq -e '.error == \"invalid-profile\"' /tmp/invalid.json",
        "nft add table inet tv_fixture",
        "nft 'add chain inet tv_fixture outbound { type filter hook output priority 0; }'",
        "nft add rule inet tv_fixture outbound ip daddr 127.0.0.2 tcp dport 22 counter",
    )
    counter = "nft list chain inet tv_fixture outbound"
    machine.fail(f"{manager} homescreen doctor --json")
    machine.succeed(f"{counter} | grep -Eq 'counter packets [1-9][0-9]* '", "nft reset rules inet tv_fixture")

    base = machine.succeed("readlink -f /run/current-system").strip()
    for generation, desired in [(f"{base}/specialisation/unmanaged", '{"version":1}'), (base, first_profile)]:
        machine.succeed(
            f"{generation}/bin/switch-to-configuration test",
            f"jq -e '. == {desired}' {profile}",
            "sha256sum -c /tmp/before",
            f"{counter} | grep -q 'counter packets 0 bytes 0'",
        )
  '';
}

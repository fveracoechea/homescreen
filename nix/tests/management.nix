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
          profile = {
            enforcement.afterBoot = "deferred";
            applications.hidePromotionalApps = {
              value = true;
              required = false;
            };
            privacy = {
              promotions = false;
              recommendations = true;
              contentRecognition = false;
              handsFreeVoice = false;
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
        };
      };

      specialisation.unmanaged.configuration.services.homescreen.tv.profile = lib.mkForce { };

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

    first_profile = """
    {
      "version": 1,
      "enforcement": {"afterBoot": "deferred"},
      "applications": {"hidePromotionalApps": {"value": true, "required": false}},
      "privacy": {
        "promotions": false,
        "recommendations": true,
        "contentRecognition": false,
        "handsFreeVoice": false,
        "homePromotion": true,
        "adCookie": false,
        "livePlus": {"value": false, "required": true}
      },
      "preloading": {
        "browser": false,
        "assistant": {"value": false, "required": false},
        "tips": {"value": false, "required": true}
      },
      "updates": {"firmware": false}
    }
    """

    def assert_profile_equivalence(standalone):
        machine.succeed(
            f"printf '%s' '{standalone}' > /tmp/standalone.json",
            f"jq -e --slurpfile standalone /tmp/standalone.json '. == $standalone[0]' {profile}",
        )
        machine.fail(
            f"{manager} homescreen plan --json > /tmp/generated.json",
            f"{manager} homescreen plan --profile /tmp/standalone.json --json > /tmp/standalone-result.json",
        )
        machine.succeed(
            "jq -e '.error == \"unreachable\"' /tmp/generated.json",
            "cmp /tmp/generated.json /tmp/standalone-result.json",
        )

    assert_profile_equivalence(first_profile)
    machine.fail(f"{manager} homescreen plan --profile /dev/null --json > /tmp/invalid.json")
    machine.succeed(
        "jq -e '.error == \"invalid-profile\"' /tmp/invalid.json",
        "nft add table inet tv_fixture",
        "nft 'add chain inet tv_fixture outbound { type filter hook output priority 0; }'",
        "nft add rule inet tv_fixture outbound ip daddr 127.0.0.2 tcp dport 22 counter",
    )
    counter = "nft list chain inet tv_fixture outbound"
    machine.fail(f"{manager} homescreen doctor --json > /tmp/doctor.json")
    machine.succeed(
        "jq -e '.error == \"unreachable\"' /tmp/doctor.json",
        f"{counter} | grep -Eq 'counter packets [1-9][0-9]* '",
        "nft reset rules inet tv_fixture",
    )

    base = machine.succeed("readlink -f /run/current-system").strip()
    for generation, desired in [(f"{base}/specialisation/unmanaged", '{"version":1}'), (base, first_profile)]:
        machine.succeed(
            f"{generation}/bin/switch-to-configuration test",
            "sha256sum -c /tmp/before",
            f"{counter} | grep -q 'counter packets 0 bytes 0'",
        )
        assert_profile_equivalence(desired)
        machine.succeed("nft reset rules inet tv_fixture")
  '';
}

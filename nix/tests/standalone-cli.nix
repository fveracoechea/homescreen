{ cli }:
{
  name = "homescreen-standalone-cli";

  nodes.machine =
    { pkgs, ... }:
    {
      environment.systemPackages = [ pkgs.jq ];
      services.openssh = {
        enable = true;
        listenAddresses = [ { addr = "127.0.0.1"; } ];
        settings.PermitRootLogin = "forced-commands-only";
        authorizedKeysFiles = [ ".ssh/authorized_keys" ];
      };
    };

  testScript = ''
    machine.wait_for_unit("sshd.service")
    command = "env PATH= ${cli}/bin/homescreen"
    machine.succeed(
        f'test "$({command} --version)" = "homescreen v${cli.version}"',
        f"{command} profile-schema | jq -e '.properties.version.enum == [1]'",
    )
    machine.fail(f"{command} doctor --host 127.0.0.2 --json > /tmp/doctor.json")
    machine.succeed(
        "jq -e '.error == \"unreachable\"' /tmp/doctor.json",
        "install -d -m 0700 /root/.ssh /tmp/homescreen-state",
        "ssh-keygen -q -t ed25519 -N \"\" -f /root/.ssh/id_ed25519",
        """{ printf 'restrict,command="id -u" '; cat /root/.ssh/id_ed25519.pub; } > /root/.ssh/authorized_keys""",
        "{ printf '127.0.0.1 '; cat /etc/ssh/ssh_host_ed25519_key.pub; } > /root/.ssh/known_hosts",
        "chmod 600 /root/.ssh/authorized_keys /root/.ssh/known_hosts",
        """printf '%s' '{"version":1}' > /tmp/profile.json""",
        f"HOMESCREEN_STATE_ROOT=/tmp/homescreen-state {command} plan --host 127.0.0.1 --profile /tmp/profile.json --json > /tmp/plan.json",
        "jq -e '.operations == [] and .blocked == false' /tmp/plan.json",
        "jq -e '.review.valid == true and .review.settings == []' /tmp/homescreen-state/recovery/recovery.json",
        'test "$(stat -c %a /tmp/homescreen-state/recovery/recovery.json)" = 600',
    )
  '';
}

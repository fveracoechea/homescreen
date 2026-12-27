import { Schema } from "effect";

export class SshReadFailed extends Schema.TaggedError<
  SshReadFailed,
  { readonly brand: unique symbol }
>()("Ssh.SshReadFailed", {
  reason: Schema.Literals([
    "unreachable",
    "host-verification",
    "unauthorized",
    "timeout",
    "output-limit",
    "ssh-failed",
  ]),
}) {}

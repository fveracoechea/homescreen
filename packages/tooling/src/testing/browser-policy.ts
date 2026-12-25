import { Schema } from "effect";

const decodeBrowserCommand = Schema.decodeUnknownSync(
  Schema.Struct({ arguments: Schema.Array(Schema.String) }),
);

export function verifiedBrowserCommand(value: unknown) {
  const command = decodeBrowserCommand(value);
  if (
    command.arguments.some((argument) =>
      /ignore-certificate|ignore-ssl|disable-web-security|allow-insecure|no-sandbox/.test(argument),
    )
  )
    throw new Error("Browser security bypass is not allowed");
  return command;
}

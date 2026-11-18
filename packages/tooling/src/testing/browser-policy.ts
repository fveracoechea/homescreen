import { z } from "zod";

export function verifiedBrowserCommand(value: unknown) {
  const command = z.object({ arguments: z.array(z.string()) }).parse(value);
  if (
    command.arguments.some((argument) =>
      /ignore-certificate|ignore-ssl|disable-web-security|allow-insecure|no-sandbox/.test(argument),
    )
  )
    throw new Error("Browser security bypass is not allowed");
  return command;
}

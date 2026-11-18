import type { AccountDetails } from "../media-api/main";

export function username(data: AccountDetails) {
  return data.username ?? "Unnamed account";
}

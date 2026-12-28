import { isBackofficeHost, isBackofficePath } from "./domain-mode.ts";

export function isAgeGateRequired(pathname: string, hostname?: string): boolean {
  return !isBackofficePath(pathname) && !isBackofficeHost(hostname);
}

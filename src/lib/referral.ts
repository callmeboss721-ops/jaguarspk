export const REFERRAL_STORAGE_KEY = "jg-referral-code";

export function cleanReferralCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9ก-๙_-]/g, "")
    .slice(0, 24);
}

/** Remembers the inviter from a shared `?ref=` link so checkout can credit them. */
export function captureReferralCode(search: string, storage: Pick<Storage, "setItem">): string {
  const code = cleanReferralCode(new URLSearchParams(search).get("ref"));
  if (code) storage.setItem(REFERRAL_STORAGE_KEY, code);
  return code;
}

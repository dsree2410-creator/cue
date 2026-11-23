import { activityLog } from "./activityLog.ts";
import { setTermsAgreed } from "./termsAgreement.ts";

/**
 * Everything kept in memory for the signed-in account, forgotten when the
 * account changes (sign-out, sign-in, or a login that was lost). Before
 * 2026-11-23 the activity log of one account was still shown after signing
 * in with another.
 */
export function resetAccountState(): void {
  activityLog.clear();
  setTermsAgreed(false);
}

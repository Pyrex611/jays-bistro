import { SITE } from "../config/site.js";

/** OPay's public app entry points (used by the tray's "Pay with OPay" transfer handoff). */
export const OPAY_PLAY_STORE = "https://play.google.com/store/apps/details?id=team.opay.pay&hl=en&gl=NG";
export const OPAY_APP_STORE = "https://apps.apple.com/ng/app/opay-beyond-banking/id1463776084";

/** True once the merchant has saved a valid OPay account number in Settings → Business details. */
export const hasOpayDetails = (settings) => /^\d{10,11}$/.test(settings?.business?.opayAccountNumber ?? "");

export function opayAccount(settings) {
  return {
    number: settings?.business?.opayAccountNumber ?? "",
    name: settings?.business?.opayAccountName?.trim() || SITE.name,
  };
}

export function detectPlatform(userAgent = "") {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  return "other";
}

/**
 * Best-effort app launch. OPay's Tap to Prefill works off the clipboard account number once the app opens;
 * Android can launch the app package directly with a Play Store fallback, iOS opens the App Store page.
 */
export function opayLaunchHref(platform) {
  if (platform === "android") {
    return `intent:#Intent;package=team.opay.pay;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;S.browser_fallback_url=${encodeURIComponent(OPAY_PLAY_STORE)};end`;
  }
  if (platform === "ios") return OPAY_APP_STORE;
  return null;
}

/**
 * Which priced regions are charged in the currency the website advertises.
 *
 * Mirrored from Web-Fire-hellobooks.ai/src/lib/billingParity.ts. The billing
 * truth is HelloBooks-Backend-Auth-V3. IN bills in INR (Razorpay); the US bills
 * in USD; CA, AU and AE bill in their own currency on the Stripe
 * local-currency rail (currency_options + PricingByCountry, live
 * 2026-11-27 → 2026-12-03), and GB, SG and NZ joined that rail on 2026-12-09.
 * So every priced region advertises the currency it is charged in, and this
 * list is empty.
 *
 * 🔴 WHAT THIS LIST IS NOT. It mirrors what the marketing site publishes, which
 * for GB / SG / NZ rests on a precondition that repo states in as many words
 * and cannot itself verify: Auth-V3 must carry PricingByCountry +
 * currency_options for each newly live country at exactly the published
 * amounts, or the card is debited the USD list while the page quotes local
 * money. If a GB / SG / NZ customer is ever found to be charged USD, the fix is
 * to add the country back to the list below (and to tell Web-Fire), not to
 * change the price.
 *
 * This list must SHRINK, never grow: add a country only if a local-currency
 * price is ever advertised before Auth-V3 charges it. Anything that QUOTES a
 * price to a customer — a voice agent above all — must say what is actually
 * charged.
 */

// Empty since 2026-11-27 (Web-Fire v12, then v14, then f5b6fafb8 on
// 2026-12-09). The 2026-09 drift — CA, GB, AU, AE, SG, NZ showing a local price
// while USD was charged — is closed on both sides: CA/AU/AE got a live
// local-currency rail on 2026-11-27 → 2026-12-03, and GB/SG/NZ moved onto the
// same rail on 2026-12-09, replacing the interim fix of pricing them in USD.
export const BILLED_IN_USD_DESPITE_LOCAL_PRICE = [] as const;

export function isBilledInUsd(country: string): boolean {
  return (BILLED_IN_USD_DESPITE_LOCAL_PRICE as readonly string[]).includes(country);
}

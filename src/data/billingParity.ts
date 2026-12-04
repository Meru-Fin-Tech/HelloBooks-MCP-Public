/**
 * Which priced regions are charged in the currency the website advertises.
 *
 * Mirrored from Web-Fire-hellobooks.ai/src/lib/billingParity.ts. The billing
 * truth is HelloBooks-Backend-Auth-V3. IN bills in INR (Razorpay); AU, CA and
 * AE bill in their own currency on the Stripe local-currency rail
 * (currency_options + PricingByCountry, live 2026-11-27 → 2026-12-03). US, GB,
 * SG and NZ bill in USD, which is exactly the figure their pages show. So every
 * priced region now advertises the currency it is charged in, and this list is
 * empty.
 *
 * This list must SHRINK, never grow: add a country only if a local-currency
 * price is ever advertised before Auth-V3 charges it. Anything that QUOTES a
 * price to a customer — a voice agent above all — must say what is actually
 * charged.
 */

// Empty since 2026-11-27 (Web-Fire v12, then v14). The 2026-09 drift — CA, GB,
// AU, AE, SG, NZ showing a local price while USD was charged — is closed on both
// sides: GB/SG/NZ are priced in USD (parity by identity, as US and KE), and
// CA/AU/AE now have a live local-currency rail that charges the figure shown.
export const BILLED_IN_USD_DESPITE_LOCAL_PRICE = [] as const;

export function isBilledInUsd(country: string): boolean {
  return (BILLED_IN_USD_DESPITE_LOCAL_PRICE as readonly string[]).includes(country);
}

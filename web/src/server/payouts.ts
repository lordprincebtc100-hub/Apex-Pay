/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

export const PAYOUTS_ENABLED = false;
export const NIGERIA_PAYOUT_ENABLED = false;
export const CROSS_BORDER_PAYOUT_ENABLED = false;

export function payoutStatus() {
  return {
    payouts_enabled: PAYOUTS_ENABLED,
    nigeria_payout_enabled: NIGERIA_PAYOUT_ENABLED,
    cross_border_payout_enabled: CROSS_BORDER_PAYOUT_ENABLED,
    reason: "not available",
  };
}

export function refusePayout(): never {
  throw new Error("Payouts, including Nigeria and other cross-border payouts, are not available");
}

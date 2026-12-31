/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

export const DISABLED_FEATURES = [
  { id: "loans", label: "Loans", reason: "not available" },
  { id: "bnpl", label: "Buy now pay later", reason: "not available" },
  { id: "cbdc", label: "CBDC wallets", reason: "not available" },
  { id: "defi", label: "DeFi", reason: "not available" },
  { id: "cheques", label: "Cheque deposits", reason: "not available" },
  { id: "gift_cards", label: "Gift cards", reason: "not available" },
  { id: "live_kyc", label: "Live identity verification", reason: "not available" },
  { id: "cards", label: "Live cards", reason: "not available" },
  { id: "nigeria_payout", label: "Nigeria payouts", reason: "not available" },
  { id: "cross_border_payout", label: "Cross-border payouts", reason: "not available" },
] as const;

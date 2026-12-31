export const DISABLED_FEATURES = [
  { id: "loans", label: "Loans", reason: "not available" },
  { id: "bnpl", label: "Buy now pay later", reason: "not available" },
  { id: "cbdc", label: "CBDC wallets", reason: "not available" },
  { id: "defi", label: "DeFi", reason: "not available" },
  { id: "cheques", label: "Cheque deposits", reason: "not available" },
  { id: "gift_cards", label: "Gift cards", reason: "not available" },
  { id: "live_kyc", label: "Live identity verification", reason: "not available" },
  { id: "cards", label: "Live cards", reason: "not available" },
] as const;

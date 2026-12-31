import { sandboxMode } from "./config";

export type AdapterEnv = {
  SANDBOX_MODE?: string;
  PAYMENT_ADAPTER?: string;
  KYC_ADAPTER?: string;
  CARD_ADAPTER?: string;
};

export type PaymentAdapter = {
  mode: "sandbox";
  addTestFunds: (amountMinor: number) => Promise<{ provider: "sandbox_mint"; reference: string }>;
  chargeRealCard: (input: { pan: string }) => Promise<never>;
};

export type KycAdapter = {
  mode: "sandbox";
  status: () => Promise<{ status: "sandbox_unverified"; live_kyc: false }>;
  submitLiveDocuments: (input: unknown) => Promise<never>;
};

export type CardAdapter = {
  mode: "sandbox";
  issueLiveCard: () => Promise<never>;
};

export type Adapters = {
  payments: PaymentAdapter;
  kyc: KycAdapter;
  cards: CardAdapter;
};

function adapterName(value: string | undefined): string {
  return (value ?? "sandbox").trim().toLowerCase() || "sandbox";
}

export function assertSandboxStartup(env: AdapterEnv = process.env as AdapterEnv): void {
  if (!sandboxMode(env as NodeJS.ProcessEnv)) {
    throw new Error("SANDBOX_MODE is required: this prototype cannot start in live mode");
  }
  for (const [key, value] of [
    ["PAYMENT_ADAPTER", env.PAYMENT_ADAPTER],
    ["KYC_ADAPTER", env.KYC_ADAPTER],
    ["CARD_ADAPTER", env.CARD_ADAPTER],
  ] as const) {
    if (adapterName(value) !== "sandbox") {
      throw new Error(`${key} must be sandbox while sandbox mode is on`);
    }
  }
}

export function loadAdapters(env: AdapterEnv = process.env as AdapterEnv): Adapters {
  assertSandboxStartup(env);
  return {
    payments: {
      mode: "sandbox",
      async addTestFunds(amountMinor: number) {
        return { provider: "sandbox_mint", reference: `sandbox_${amountMinor}` };
      },
      async chargeRealCard() {
        throw new Error("Sandbox mode: real card charges are disabled");
      },
    },
    kyc: {
      mode: "sandbox",
      async status() {
        return { status: "sandbox_unverified", live_kyc: false };
      },
      async submitLiveDocuments() {
        throw new Error("Sandbox mode: live KYC is disabled");
      },
    },
    cards: {
      mode: "sandbox",
      async issueLiveCard() {
        throw new Error("Sandbox mode: live card issuing is disabled");
      },
    },
  };
}

let loaded: Adapters | null = null;

export function adapters(): Adapters {
  loaded ??= loadAdapters();
  return loaded;
}

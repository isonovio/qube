export type AccountIdentity = { integration: string; accountId: string };
export type KnownAccount = AccountIdentity & { name: string | null; approvedAt: number };

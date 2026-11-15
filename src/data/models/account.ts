export type Account = { integration: string; accountId: string };
export type AccountIdentity = Account;
export type AccountMetadata = { name: string | null };
export type AccountStatus = Account & { approvedAt: number; revision: number };
export type AccountRecord = {
    account: Account & { metadata: AccountMetadata };
    status: AccountStatus;
};

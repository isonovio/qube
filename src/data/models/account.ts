export interface AccountIdentity {
    integration: string;
    id: string;
}

export function accountKey(identity: AccountIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export interface AccountMetadata {
    name: string | null;
}

export type AccountStatus = object;

export interface AppAccountRecord<M = AccountMetadata, S extends AccountStatus = AccountStatus> {
    identity: AccountIdentity;
    metadata: M;
    status: S;
}

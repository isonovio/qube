export interface BackupActions {
    readonly status: {
        readonly directory: { readonly name: string } | null;
        readonly lastSavedAt: number | null;
        readonly busy: boolean;
        readonly error: string;
    };
    readonly supported: boolean;
    readonly working: boolean;
    readonly error: string;
    readonly message: string;
    select(): Promise<void>;
    reconnect(): Promise<void>;
    clear(): Promise<void>;
    disconnect(): Promise<void>;
    openFolder(): Promise<void>;
}

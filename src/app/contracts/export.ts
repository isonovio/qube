export interface ExportControl {
    readonly busy: boolean;
    readonly error: string;
    readonly message: string;
    exportSnapshot(): Promise<void>;
    dispose(): void;
}

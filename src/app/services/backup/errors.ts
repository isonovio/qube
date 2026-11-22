export function isMissingBackupEntry(cause: unknown): boolean {
    return cause instanceof DOMException && cause.name === "NotFoundError";
}

export function backupErrorMessage(cause: unknown, fallback: string): string {
    if (isMissingBackupEntry(cause)) return "The backup folder or its last backup file is missing. Click Change folder to select an existing folder and start a new backup chain.";
    return cause instanceof Error ? cause.message : fallback;
}

import { openDB, type DBSchema } from "idb";
import type { BackupDirectory } from "../filesystem/directory.ts";
import type { Checkpoint } from "../../backup/format.ts";

export type BackupSettings = {
    directory: BackupDirectory;
    chainId: string;
    checkpoint: Checkpoint | null;
    lastSavedAt: number | null;
};

interface SettingsSchema extends DBSchema {
    settings: { key: string; value: BackupSettings };
}

async function database() {
    return openDB<SettingsSchema>("qube-backup", 1, {
        upgrade(db) {
            db.createObjectStore("settings");
        },
    });
}

export async function loadBackupSettings(): Promise<BackupSettings | null> {
    const db = await database();
    try {
        return (await db.get("settings", "active")) ?? null;
    } finally {
        db.close();
    }
}

export async function saveBackupSettings(
    settings: BackupSettings,
): Promise<void> {
    const db = await database();
    try {
        await db.put("settings", settings, "active");
    } finally {
        db.close();
    }
}

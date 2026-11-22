import { type DBSchema, openDB } from "idb";

import type { BackupState } from "#src/app/services/backup/models/state.ts";

interface BackupStateSchema extends DBSchema {
    settings: { key: string; value: BackupState };
}

async function database() {
    return openDB<BackupStateSchema>("qube-backup", 1, {
        upgrade(db) {
            db.createObjectStore("settings");
        },
    });
}

export async function loadBackupState(): Promise<BackupState | null> {
    const db = await database();
    try {
        return (await db.get("settings", "active")) ?? null;
    } finally {
        db.close();
    }
}

export async function saveBackupState(state: BackupState): Promise<void> {
    const db = await database();
    try {
        await db.put("settings", state, "active");
    } finally {
        db.close();
    }
}

export async function clearBackupState(): Promise<void> {
    const db = await database();
    try {
        await db.delete("settings", "active");
    } finally {
        db.close();
    }
}

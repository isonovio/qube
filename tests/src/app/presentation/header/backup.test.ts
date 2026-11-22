import assert from "node:assert/strict";
import { test } from "node:test";

import type { ActionControl, Control } from "#src/app/contracts/controls.ts";
import type { BackupActions } from "#src/app/controls/backup/control.svelte.ts";
import type { RestoreControl, RestoreState } from "#src/app/controls/restore/control.svelte.ts";
import { backupGroup } from "#src/app/presentation/header/backup.ts";

function backup(overrides: Partial<Pick<BackupActions, "status" | "supported" | "action">> = {}): BackupActions {
    const act = async () => {};
    return {
        status: { connection: null, run: { phase: "idle" } },
        supported: true,
        action: { phase: "idle" },
        select: act,
        reconnect: act,
        clear: act,
        disconnect: act,
        openFolder: act,
        ...overrides,
    };
}

function recovery(state: RestoreState = { phase: "idle" }): RestoreControl {
    return { state, select: async () => {}, restore: async () => {}, cancel() {}, dispose() {} };
}

function summary(controls: readonly Control[]): string[] {
    return controls.map((control) =>
        control.kind === "action" ? `${control.id}:${control.label}:${control.available}` : control.kind === "text" ? `${control.id}:${control.text}` : control.id,
    );
}

const folder = { name: "Backups" } as FileSystemDirectoryHandle;
const selection = { name: "Old folder", candidate: { preview: { createdAt: 0, items: 3, feeds: 2, accounts: 1, categories: 0 }, restore: async () => {} } };

test("the backup group offers folder setup and recovery while no folder is connected", () => {
    assert.deepEqual(summary(backupGroup(backup({ supported: false }), recovery()).controls), [
        "folder:No folder selected",
        "unsupported:Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api, then relaunch.",
    ]);
    assert.deepEqual(summary(backupGroup(backup(), recovery()).controls), ["folder:No folder selected", "choose:Choose folder:true", "recover:Recover:true"]);
    const previewing = backupGroup(backup(), recovery({ phase: "ready", selection, failure: null })).controls;
    assert.deepEqual(
        previewing.map((control) => control.id),
        ["folder", "choose", "recover", "preview", "replace", "cancel", "recovery-info"],
    );
    assert.equal((previewing[4] as ActionControl).available, true);
    const preparing = backupGroup(backup(), recovery({ phase: "preparing" })).controls;
    assert.deepEqual(summary(preparing), ["folder:No folder selected", "choose:Choose folder:false", "recover:Recover:false"]);
});

test("the backup group offers folder actions, the last save and the last outcome once a folder is connected", () => {
    const connected = backup({
        status: { connection: { directory: folder, lastSavedAt: 0 }, run: { phase: "idle" } },
        action: { phase: "succeeded", message: "Removed 2 older backup files." },
    });
    const controls = backupGroup(connected, recovery({ phase: "ready", selection, failure: null })).controls;
    assert.deepEqual(
        controls.map((control) => control.id),
        ["folder", "choose", "reconnect", "open", "disconnect", "clear", "last", "message"],
    );
    assert.deepEqual(summary(controls).slice(0, 6), [
        "folder:Backups",
        "choose:Change folder:true",
        "reconnect:Reconnect:true",
        "open:Open backup folder:true",
        "disconnect:Disconnect:true",
        "clear:Clear older backups:true",
    ]);
    assert.equal((controls[3] as ActionControl).title, "Browse backup files in a native file dialog.");
    assert.match(summary(controls)[6]!, /^last:Last backup: \d{4}-\d{2}-\d{2} /);
    assert.equal(summary(controls)[7], "message:Removed 2 older backup files.");

    const fresh = backupGroup(backup({ status: { connection: { directory: folder, lastSavedAt: null }, run: { phase: "running" } } }), recovery()).controls;
    assert.deepEqual(summary(fresh), [
        "folder:Backups",
        "choose:Change folder:false",
        "reconnect:Reconnect:false",
        "open:Open backup folder:false",
        "disconnect:Disconnect:false",
        "clear:Clear older backups:false",
    ]);
    const neverSaved = backupGroup(backup({ status: { connection: { directory: folder, lastSavedAt: null }, run: { phase: "idle" } } }), recovery()).controls;
    assert.equal(summary(neverSaved).at(-1), "clear:Clear older backups:false");
    const acting = backupGroup(
        backup({ status: { connection: { directory: folder, lastSavedAt: 0 }, run: { phase: "idle" } }, action: { phase: "running" } }),
        recovery(),
    ).controls;
    assert.equal((acting[1] as ActionControl).available, false);
});

test("the backup group reports a recovery failure before a folder action failure before an automatic run failure", () => {
    const failing = backup({ status: { connection: null, run: { phase: "failed", message: "run" } }, action: { phase: "failed", message: "action" } });
    assert.equal(backupGroup(failing, recovery({ phase: "failed", message: "recovery" })).error, "recovery");
    assert.equal(backupGroup(failing, recovery()).error, "action");
    assert.equal(backupGroup(backup({ status: failing.status }), recovery()).error, "run");
    assert.equal(backupGroup(backup(), recovery()).error, "");
});

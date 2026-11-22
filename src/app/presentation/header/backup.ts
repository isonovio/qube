import { action, type Control, type ControlGroup, text } from "#src/app/contracts/controls.ts";
import type { BackupActions } from "#src/app/controls/backup/control.svelte.ts";
import { restoreBusy, type RestoreControl, restoreFailure } from "#src/app/controls/restore/control.svelte.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";
import { failureMessage, isRunning, successMessage } from "#src/app/services/operations/operation.svelte.ts";

import { restorePreviewControls } from "./restore.ts";

const unsupported = text("unsupported", "Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api, then relaunch.");

function disconnectedControls(control: BackupActions, recovery: RestoreControl, available: boolean): Control[] {
    const preview = restorePreviewControls(recovery, available);
    return [
        ...(control.supported ? [action("choose", "Choose folder", control.select, { available }), action("recover", "Recover", recovery.select, { available })] : [unsupported]),
        ...preview,
        ...(preview.length ? [text("recovery-info", "After restoring, connect this folder and start a new backup chain. Existing files will be kept.")] : []),
    ];
}

function folderActions(control: BackupActions, saved: boolean, available: boolean): Control[] {
    return [
        action("choose", "Change folder", control.select, { available }),
        action("reconnect", "Reconnect", control.reconnect, { available }),
        action("open", "Open backup folder", control.openFolder, { available, title: "Browse backup files in a native file dialog." }),
        action("disconnect", "Disconnect", control.disconnect, { available }),
        action("clear", "Clear older backups", control.clear, { available: available && saved }),
    ];
}

function connectedControls(control: BackupActions, lastSavedAt: number | null, available: boolean): Control[] {
    return [
        ...(control.supported ? folderActions(control, lastSavedAt !== null, available) : [unsupported]),
        ...(lastSavedAt !== null ? [text("last", `Last backup: ${formatDateTime(lastSavedAt)}`)] : []),
    ];
}

export function backupGroup(control: BackupActions, recovery: RestoreControl): ControlGroup {
    const { connection, run } = control.status;
    const available = !isRunning(control.action) && run.phase !== "running" && !restoreBusy(recovery.state);
    const message = successMessage(control.action);
    return {
        id: "backup",
        title: "Backup",
        error: restoreFailure(recovery.state) || failureMessage(control.action) || (run.phase === "failed" ? run.message : ""),
        controls: [
            text("folder", connection?.directory.name ?? "No folder selected"),
            ...(connection ? connectedControls(control, connection.lastSavedAt, available) : disconnectedControls(control, recovery, available)),
            ...(message ? [text("message", message)] : []),
        ],
    };
}

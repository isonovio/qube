import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { BackupActions } from "#src/app/controls/backup/control.svelte.ts";
import { restoreBusy, type RestoreControl, restoreFailure, restoreSelection } from "#src/app/controls/restore/control.svelte.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";
import { failureMessage, isRunning, successMessage } from "#src/app/services/operations/operation.svelte.ts";

import { restorePreviewControls } from "./restore.ts";

export function backupGroup(control: BackupActions, recovery: RestoreControl): ControlGroup {
    const { connection, run } = control.status;
    const lastSavedAt = connection?.lastSavedAt ?? null;
    const available = !isRunning(control.action) && run.phase !== "running" && !restoreBusy(recovery.state);
    const message = successMessage(control.action);
    return {
        id: "backup",
        title: "Backup",
        error: restoreFailure(recovery.state) || failureMessage(control.action) || (run.phase === "failed" ? run.message : ""),
        controls: [
            {
                kind: "text",
                id: "folder",
                text: connection?.directory.name ?? "No folder selected",
            },
            ...(control.supported
                ? [action("choose", connection ? "Change folder" : "Choose folder", control.select, available)]
                : [
                      {
                          kind: "text" as const,
                          id: "unsupported",
                          text: "Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api, then relaunch.",
                      },
                  ]),
            ...(control.supported && !connection ? [action("recover", "Recover", recovery.select, available)] : []),
            ...(!connection ? restorePreviewControls(recovery, available) : []),
            ...(restoreSelection(recovery.state) && !connection
                ? [{ kind: "text" as const, id: "recovery-info", text: "After restoring, connect this folder and start a new backup chain. Existing files will be kept." }]
                : []),
            ...(control.supported && connection
                ? [
                      action("reconnect", "Reconnect", control.reconnect, available),
                      { ...action("open", "Open backup folder", control.openFolder, available), title: "Browse backup files in a native file dialog." },
                      action("disconnect", "Disconnect", control.disconnect, available),
                      action("clear", "Clear older backups", control.clear, available && lastSavedAt !== null),
                  ]
                : []),
            ...(lastSavedAt !== null
                ? [
                      {
                          kind: "text" as const,
                          id: "last",
                          text: `Last backup: ${formatDateTime(lastSavedAt)}`,
                      },
                  ]
                : []),
            ...(message
                ? [
                      {
                          kind: "text" as const,
                          id: "message",
                          text: message,
                      },
                  ]
                : []),
        ],
    };
}

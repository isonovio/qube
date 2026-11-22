import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { BackupActions } from "#src/app/controls/backup/control.svelte.ts";
import { restoreBusy, type RestoreControl, restoreFailure, restoreSelection } from "#src/app/controls/restore/control.svelte.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";
import { failureMessage, isRunning, successMessage } from "#src/app/services/operations/operation.svelte.ts";

import { restorePreviewControls } from "./restore.ts";

export function backupGroup(control: BackupActions, recovery: RestoreControl): ControlGroup {
    const status = control.status;
    const available = !isRunning(control.action) && !status.busy && !restoreBusy(recovery.state);
    const message = successMessage(control.action);
    return {
        id: "backup",
        title: "Backup",
        error: restoreFailure(recovery.state) || failureMessage(control.action) || status.error,
        controls: [
            {
                kind: "text",
                id: "folder",
                text: status.directory?.name ?? "No folder selected",
            },
            ...(control.supported
                ? [action("choose", status.directory ? "Change folder" : "Choose folder", control.select, available)]
                : [
                      {
                          kind: "text" as const,
                          id: "unsupported",
                          text: "Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api, then relaunch.",
                      },
                  ]),
            ...(control.supported && !status.directory ? [action("recover", "Recover", recovery.select, available)] : []),
            ...(!status.directory ? restorePreviewControls(recovery, available) : []),
            ...(restoreSelection(recovery.state) && !status.directory
                ? [{ kind: "text" as const, id: "recovery-info", text: "After restoring, connect this folder and start a new backup chain. Existing files will be kept." }]
                : []),
            ...(control.supported && status.directory
                ? [
                      action("reconnect", "Reconnect", control.reconnect, available),
                      { ...action("open", "Open backup folder", control.openFolder, available), title: "Browse backup files in a native file dialog." },
                      action("disconnect", "Disconnect", control.disconnect, available),
                      action("clear", "Clear older backups", control.clear, available && status.lastSavedAt !== null),
                  ]
                : []),
            ...(status.lastSavedAt !== null
                ? [
                      {
                          kind: "text" as const,
                          id: "last",
                          text: `Last backup: ${formatDateTime(status.lastSavedAt)}`,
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

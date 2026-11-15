import { action, type ControlGroup } from "../../contracts/controls.ts";
import { formatDateTime } from "../format/date.ts";
import type { createBackupControl } from "../../controls/backup/control.svelte.ts";

export function backupGroup(
    control: ReturnType<typeof createBackupControl>,
): ControlGroup {
    const status = control.status;
    const available = !control.working && !status.busy;
    return {
        id: "backup",
        title: "Backup",
        error: control.error || status.error,
        controls: [
            {
                kind: "text",
                id: "folder",
                text: status.directory?.name ?? "No folder selected",
            },
            ...(control.supported
                ? [
                      action(
                          "choose",
                          status.directory ? "Change folder" : "Choose folder",
                          control.select,
                          available,
                      ),
                  ]
                : [
                      {
                          kind: "text" as const,
                          id: "unsupported",
                          text: "Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api, then relaunch.",
                      },
                  ]),
            ...(control.supported && status.directory
                ? [
                      action(
                          "reconnect",
                          "Reconnect",
                          control.reconnect,
                          available,
                      ),
                      action(
                          "clear",
                          "Clear older backups",
                          control.clear,
                          available && status.lastSavedAt !== null,
                      ),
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
            ...(control.message
                ? [
                      {
                          kind: "text" as const,
                          id: "message",
                          text: control.message,
                      },
                  ]
                : []),
        ],
    };
}

import type { RestoreControl } from "../../contracts/restore.ts";
import { formatDateTime } from "../format/date.ts";
import { action, type ControlGroup } from "../../contracts/controls.ts";
import type { ExportControl } from "../../contracts/export.ts";

export function snapshotGroup(control: ExportControl, restore: RestoreControl): ControlGroup {
    return {
        id: "snapshot",
        title: "Snapshot",
        error: restore.error || control.error,
        controls: [
            action("export", "Export snapshot", control.exportSnapshot, !control.busy && !restore.busy),
            action("select", "Restore snapshot", restore.select, !restore.busy && !control.busy),
            ...(restore.preview
                ? [
                      {
                          kind: "text" as const,
                          id: "preview",
                          text: `${restore.preview.filename} · ${formatDateTime(restore.preview.createdAt)} · ${restore.preview.items} items · ${restore.preview.feeds} feeds · ${restore.preview.accounts} accounts · ${restore.preview.categories} categories`,
                      },
                      action("replace", "Replace library", restore.restore, !restore.busy && !control.busy),
                      action("cancel", "Cancel", restore.cancel, !restore.busy),
                  ]
                : []),
            ...(control.message ? [{ kind: "text" as const, id: "message", text: control.message }] : []),
        ],
    };
}

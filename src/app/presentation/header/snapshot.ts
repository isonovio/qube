import type { RestoreControl } from "../../contracts/restore.ts";
import { restorePreviewControls } from "./restore.ts";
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
            ...restorePreviewControls(restore, !control.busy),
            ...(control.message ? [{ kind: "text" as const, id: "message", text: control.message }] : []),
        ],
    };
}

import { action, type ControlGroup } from "../../contracts/controls.ts";
import type { ExportControl } from "../../contracts/export.ts";

export function snapshotGroup(control: ExportControl): ControlGroup {
    return {
        id: "snapshot",
        title: "Snapshot",
        error: control.error,
        controls: [
            action("export", "Export snapshot", control.exportSnapshot, !control.busy),
            ...(control.message ? [{ kind: "text" as const, id: "message", text: control.message }] : []),
        ],
    };
}

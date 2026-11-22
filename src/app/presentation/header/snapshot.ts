import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { ExportControl } from "#src/app/controls/export/control.svelte.ts";
import type { RestoreControl } from "#src/app/controls/restore/control.svelte.ts";

import { restorePreviewControls } from "./restore.ts";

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

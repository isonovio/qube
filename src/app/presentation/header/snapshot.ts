import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { ExportControl } from "#src/app/controls/export/control.svelte.ts";
import { restoreBusy, type RestoreControl, restoreFailure } from "#src/app/controls/restore/control.svelte.ts";
import { failureMessage, isRunning, successMessage } from "#src/app/services/operations/operation.svelte.ts";

import { restorePreviewControls } from "./restore.ts";

export function snapshotGroup(control: ExportControl, restore: RestoreControl): ControlGroup {
    const exporting = isRunning(control.state);
    const restoring = restoreBusy(restore.state);
    const message = successMessage(control.state);
    return {
        id: "snapshot",
        title: "Snapshot",
        error: restoreFailure(restore.state) || failureMessage(control.state),
        controls: [
            action("export", "Export snapshot", control.exportSnapshot, !exporting && !restoring),
            action("select", "Restore snapshot", restore.select, !restoring && !exporting),
            ...restorePreviewControls(restore, !exporting),
            ...(message ? [{ kind: "text" as const, id: "message", text: message }] : []),
        ],
    };
}

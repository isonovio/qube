import type { Control } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import { restoreBusy, type RestoreControl, restoreSelection } from "#src/app/controls/restore/control.svelte.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";

export function restorePreviewControls(control: RestoreControl, available = true): Control[] {
    const selection = restoreSelection(control.state);
    if (!selection) return [];
    const preview = selection.candidate.preview;
    const busy = restoreBusy(control.state);
    return [
        {
            kind: "text",
            id: "preview",
            text: `${selection.name} · ${formatDateTime(preview.createdAt)} · ${preview.items} items · ${preview.feeds} feeds · ${preview.accounts} accounts · ${preview.categories} categories`,
        },
        action("replace", "Replace library", control.restore, available && !busy),
        action("cancel", "Cancel", control.cancel, !busy),
    ];
}

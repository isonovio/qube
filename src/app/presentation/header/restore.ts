import type { RestoreControl } from "../../contracts/restore.ts";
import { action, type Control } from "../../contracts/controls.ts";
import { formatDateTime } from "../format/date.ts";

export function restorePreviewControls(control: RestoreControl, available = true): Control[] {
    const preview = control.preview;
    return preview
        ? [
              {
                  kind: "text",
                  id: "preview",
                  text: `${preview.name} · ${formatDateTime(preview.createdAt)} · ${preview.items} items · ${preview.feeds} feeds · ${preview.accounts} accounts · ${preview.categories} categories`,
              },
              action("replace", "Replace library", control.restore, available && !control.busy),
              action("cancel", "Cancel", control.cancel, !control.busy),
          ]
        : [];
}

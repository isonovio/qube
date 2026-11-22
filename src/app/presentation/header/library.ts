import { action, type ControlGroup } from "#src/app/contracts/controls.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";

export function libraryGroup(library: Pick<LibraryView, "status"> & { refresh(): Promise<void> }): ControlGroup {
    async function refresh(): Promise<void> {
        await library.refresh().catch(() => {});
    }
    return { id: "library", title: "Library", controls: [action("refresh", "Refresh", refresh, { available: library.status.phase !== "loading" })] };
}

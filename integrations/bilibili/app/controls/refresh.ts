import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import { hour } from "#src/data/duration.ts";
import type { Library } from "#src/data/library/library.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import { refreshDynamics } from "#integrations/bilibili/app/sync/dynamics/refresh.ts";
import { loadFollowings } from "#integrations/bilibili/app/sync/followings/load.ts";
import { refreshHistory } from "#integrations/bilibili/app/sync/history/refresh.ts";

export interface RefreshContext {
    shouldStop(): boolean;
    progress(message: string): void;
    failed(message: string): void;
}

export async function refreshUpdates(library: Library, context: RefreshContext, automatic: boolean): Promise<void> {
    const steps = [
        async () => {
            context.progress("Refreshing history…");
            await refreshHistory(
                library,
                async (pages) => {
                    context.progress(`Refreshing history: ${pages} page(s).`);
                },
                context.shouldStop,
            );
        },
        async () => {
            context.progress("Refreshing followed feeds…");
            await loadFollowings(
                library,
                (loaded, total) => {
                    context.progress(`Refreshing followed feeds: ${loaded} / ${total}`);
                },
                context.shouldStop,
                automatic ? hour : 0,
            );
        },
        async () => {
            context.progress("Refreshing dynamics…");
            await refreshDynamics(
                library,
                async (loaded) => {
                    context.progress(`Refresh dynamics: ${loaded} videos processed.`);
                },
                context.shouldStop,
            );
        },
    ];
    for (const step of steps) {
        if (context.shouldStop()) break;
        try {
            await step();
        } catch (cause) {
            if (cause instanceof UnknownAccountError) throw cause;
            context.failed(errorMessage(cause, "Could not refresh updates."));
        }
    }
}

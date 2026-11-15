import type { ControlContext } from "../../../src/app/contracts/context.ts";
import { type HistoryAccess } from "../adapters/history.ts";
import { refreshHistory } from "../adapters/refresh-history.ts";
import {
    loadFollowings,
    type FollowingsAccess,
} from "../adapters/followings.ts";
import { refreshDynamics, type DynamicsAccess } from "../adapters/dynamics.ts";
import { UnknownAccountError } from "../adapters/account-history.ts";

export interface RefreshAccess {
    history: HistoryAccess;
    followings: FollowingsAccess;
    dynamics: DynamicsAccess;
}

export interface RefreshContext extends ControlContext {
    failed(message: string): void;
}

export async function refreshUpdates(
    access: RefreshAccess,
    context: RefreshContext,
    automatic: boolean,
): Promise<void> {
    const steps = [
        async () => {
            context.progress("Refreshing history…");
            await refreshHistory(
                access.history,
                async (pages) => {
                    context.progress(`Refreshing history: ${pages} page(s).`);
                    await context.changed();
                },
                context.stopped,
            );
        },
        async () => {
            context.progress("Refreshing followed feeds…");
            const result = await loadFollowings(
                access.followings,
                (loaded, total) => {
                    context.progress(
                        `Refreshing followed feeds: ${loaded} / ${total}`,
                    );
                },
                context.stopped,
                automatic ? 3600000 : 0,
            );
            if (result && !context.stopped()) await context.changed();
        },
        async () => {
            context.progress("Refreshing dynamics…");
            await refreshDynamics(
                access.dynamics,
                async (loaded) => {
                    context.progress(
                        `Refresh dynamics: ${loaded} videos processed.`,
                    );
                    await context.changed();
                },
                context.stopped,
            );
        },
    ];
    for (const step of steps) {
        if (context.stopped()) break;
        try {
            await step();
        } catch (cause) {
            if (cause instanceof UnknownAccountError) throw cause;
            context.failed(
                cause instanceof Error
                    ? cause.message
                    : "Could not refresh updates.",
            );
        }
    }
}

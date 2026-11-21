import type { ControlContext } from "../../../src/app/contracts/context.ts";
import { UnknownAccountError } from "../adapters/account/unknown-account.ts";
import { refreshDynamics } from "../adapters/dynamics/refresh.ts";
import { loadFollowings } from "../adapters/followings/load.ts";
import { refreshHistory } from "../adapters/history/refresh.ts";
import { type DynamicsAccess } from "../contracts/dynamics.ts";
import { type FollowingsAccess } from "../contracts/followings.ts";
import { type HistoryAccess } from "../contracts/history.ts";

export interface RefreshAccess {
    history: HistoryAccess;
    followings: FollowingsAccess;
    dynamics: DynamicsAccess;
}

export interface RefreshContext extends ControlContext {
    failed(message: string): void;
}

export async function refreshUpdates(access: RefreshAccess, context: RefreshContext, automatic: boolean): Promise<void> {
    const steps = [
        async () => {
            context.progress("Refreshing history…");
            await refreshHistory(
                access.history,
                async (pages) => {
                    context.progress(`Refreshing history: ${pages} page(s).`);
                },
                context.shouldStop,
            );
        },
        async () => {
            context.progress("Refreshing followed feeds…");
            await loadFollowings(
                access.followings,
                (loaded, total) => {
                    context.progress(`Refreshing followed feeds: ${loaded} / ${total}`);
                },
                context.shouldStop,
                automatic ? 3600000 : 0,
            );
        },
        async () => {
            context.progress("Refreshing dynamics…");
            await refreshDynamics(
                access.dynamics,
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
            context.failed(cause instanceof Error ? cause.message : "Could not refresh updates.");
        }
    }
}

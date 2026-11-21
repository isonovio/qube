import type { ControlContext } from "../../../../src/app/contracts/context.ts";
import { type DynamicsAccess } from "../../data/access/dynamics.ts";
import { type FollowingsAccess } from "../../data/access/followings.ts";
import { type HistoryAccess } from "../../data/access/history.ts";
import { UnknownAccountError } from "../accounts/unknown-account.ts";
import { refreshDynamics } from "../sync/dynamics/refresh.ts";
import { loadFollowings } from "../sync/followings/load.ts";
import { refreshHistory } from "../sync/history/refresh.ts";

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

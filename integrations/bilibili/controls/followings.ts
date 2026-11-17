import type { ControlContext } from "../../../src/app/contracts/context.ts";
import { loadFollowings, type FollowingsAccess } from "../adapters/followings.ts";

export async function loadFollowingsControl(access: FollowingsAccess, context: ControlContext): Promise<void> {
    await loadFollowings(
        access,
        (loaded, total) => {
            context.progress(`Loading followed feeds: ${loaded} / ${total}`);
        },
        context.shouldStop,
    );
}

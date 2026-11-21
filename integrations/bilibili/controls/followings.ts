import type { ControlContext } from "../../../src/app/contracts/context.ts";
import { loadFollowings } from "../adapters/followings/load.ts";
import { type FollowingsAccess } from "../contracts/followings.ts";

export async function loadFollowingsControl(access: FollowingsAccess, context: ControlContext): Promise<void> {
    await loadFollowings(
        access,
        (loaded, total) => {
            context.progress(`Loading followed feeds: ${loaded} / ${total}`);
        },
        context.shouldStop,
    );
}

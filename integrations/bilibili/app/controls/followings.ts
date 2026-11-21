import type { ControlContext } from "../../../../src/app/contracts/context.ts";
import { type FollowingsAccess } from "../../data/access/followings.ts";
import { loadFollowings } from "../sync/followings/load.ts";

export async function loadFollowingsControl(access: FollowingsAccess, context: ControlContext): Promise<void> {
    await loadFollowings(
        access,
        (loaded, total) => {
            context.progress(`Loading followed feeds: ${loaded} / ${total}`);
        },
        context.shouldStop,
    );
}

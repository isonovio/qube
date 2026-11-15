import type { ControlContext } from "../../../src/app/contracts/context.ts";
import {
    loadFollowings,
    type FollowingsAccess,
} from "../adapters/followings.ts";

export async function loadFollowingsControl(
    access: FollowingsAccess,
    context: ControlContext,
): Promise<void> {
    const result = await loadFollowings(
        access,
        (loaded, total) => {
            context.progress(`Loading followed feeds: ${loaded} / ${total}`);
        },
        context.stopped,
    );
    if (result && !context.stopped()) await context.changed();
}

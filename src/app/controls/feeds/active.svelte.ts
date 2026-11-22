import { untrack } from "svelte";

import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { FeedView } from "#src/app/contracts/library.ts";

export function watchActiveFeed(queue: { readonly activeFeed: FeedView | null }, integrations: readonly Pick<IntegrationRuntime, "id" | "openFeed">[]): () => void {
    return $effect.root(() => {
        $effect(() => {
            const current = queue.activeFeed;
            untrack(() => {
                for (const integration of integrations) integration.openFeed(current?.identity.integration === integration.id ? current.identity : null);
            });
        });
    });
}

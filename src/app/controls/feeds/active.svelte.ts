import { untrack } from "svelte";
import type { FeedView } from "#src/app/contracts/library.ts";
import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";

export function watchActiveFeed(feed: () => FeedView | null, integrations: readonly Pick<IntegrationRuntime, "id" | "openFeed">[]): () => void {
    return $effect.root(() => {
        $effect(() => {
            const current = feed();
            untrack(() => {
                for (const integration of integrations) integration.openFeed(current?.identity.integration === integration.id ? current.identity : null);
            });
        });
    });
}

import type { LibraryProvider } from "./library-provider.ts";
import type { ItemRecord, Storage } from "../../data/storage/access.ts";
import type { FeedView } from "./library.ts";
import type { ControlGroup } from "./controls.ts";

export interface IntegrationRuntime {
    id: string;
    controls(): readonly ControlGroup[];
    feedControls(feed: FeedView): readonly ControlGroup[];
    openFeed(feed: FeedView | null): void;
    needsMetadata(record: ItemRecord, now?: number): boolean;
    loadMetadata(storage: Storage, record: ItemRecord): Promise<void>;
    start(): void;
    dispose(): void;
}
export interface IntegrationDefinition {
    library: LibraryProvider;
    create(): IntegrationRuntime;
}

import type { Library } from "../../data/library/library.ts";
import type { RecordMigration } from "../../data/library/record-migration.ts";
import type { LibraryProvider } from "./library-provider.ts";
import type { AppItemRecord } from "../../data/models/item.ts";
import type { FeedView } from "./library.ts";
import type { ControlGroup } from "./controls.ts";

export interface IntegrationRuntime {
    id: string;
    controls(): readonly ControlGroup[];
    feedControls(feed: FeedView): readonly ControlGroup[];
    openFeed(feed: FeedView | null): void;
    needsMetadata(record: AppItemRecord, now?: number): boolean;
    loadMetadata(record: AppItemRecord): Promise<void>;
    start(): void;
    dispose(): void;
}
export interface IntegrationDefinition {
    recordMigration?: RecordMigration;
    library: LibraryProvider;
    create(library: Library): IntegrationRuntime;
}

import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import type { RecordMigration } from "#src/data/library/record-migration.ts";
import type { AppFeedRecord, FeedIdentity } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";
import type { SnapshotValidator } from "#src/data/snapshot/library/restore.ts";

import type { ControlGroup } from "./controls.ts";
import type { FeedStatusView, ItemView } from "./library.ts";

export interface LibraryProvider {
    id: string;
    projectItem(record: AppItemRecord): ItemView;
    feedLoadState(record: AppFeedRecord): FeedStatusView["itemsLoadState"];
}
export interface IntegrationRuntime {
    id: string;
    controls(): readonly ControlGroup[];
    feedControls(identity: FeedIdentity): readonly ControlGroup[];
    openFeed(identity: FeedIdentity | null): void;
    needsMetadata(record: AppItemRecord, now?: number): boolean;
    loadMetadata(record: AppItemRecord): Promise<void>;
    start(): void;
    dispose(): void;
}
export interface IntegrationDefinition {
    snapshotValidator: SnapshotValidator;
    recordMigration?: RecordMigration;
    library: LibraryProvider;
    create(library: Library, jobs: Jobs): IntegrationRuntime;
}

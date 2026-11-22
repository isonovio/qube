import type { SnapshotValidator } from "../../data/snapshot/library/restore.ts";
import type { Library } from "../../data/library/library.ts";
import type { RecordMigration } from "../../data/library/record-migration.ts";
import type { LibraryProvider } from "./library-provider.ts";
import type { AppItemRecord } from "../../data/models/item.ts";
import type { FeedIdentity } from "../../data/models/feed.ts";
import type { ControlGroup } from "./controls.ts";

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
    create(library: Library): IntegrationRuntime;
}

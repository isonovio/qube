import type { DataProvider } from "../../data/models/provider.ts";
import type { ItemRecord, Storage } from "../../data/storage/access.ts";
import type { LibraryFeed } from "../../data/models/library.ts";
import type { ControlGroup } from "./controls.ts";

export interface IntegrationRuntime {
    id: string;
    controls(): readonly ControlGroup[];
    feedControls(feed: LibraryFeed): readonly ControlGroup[];
    openFeed(feed: LibraryFeed | null): void;
    needsMetadata(record: ItemRecord, now?: number): boolean;
    loadMetadata(storage: Storage, record: ItemRecord): Promise<void>;
    start(): void;
    dispose(): void;
}
export interface IntegrationDefinition {
    data: DataProvider;
    create(): IntegrationRuntime;
}

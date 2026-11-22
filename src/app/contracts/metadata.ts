import type { AppItemRecord } from "#src/data/models/item.ts";

export interface MetadataControl {
    ensure(record: Pick<AppItemRecord, "identity">, retry?: boolean): Promise<void>;
    dispose(): void;
}

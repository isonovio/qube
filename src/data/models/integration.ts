export interface ItemIntegration<Metadata, Status, Snapshot> {
    reconcileMetadata(previous: Metadata | null, snapshot: Snapshot): Metadata;
    reconcileStatus(previous: Status, incoming: Status, metadata: Metadata): Status;
}

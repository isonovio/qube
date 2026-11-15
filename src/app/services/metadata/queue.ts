import type { ItemRecord } from "../../../data/storage/access.ts";

export function createMetadataQueue(
    load: (record: ItemRecord) => Promise<void>,
): (record: ItemRecord, retry?: boolean) => Promise<void> {
    const requests = new Map<string, Promise<void>>();
    let tail = Promise.resolve();
    return (record, retry = false) => {
        if (!retry && requests.has(record.item.id))
            return requests.get(record.item.id)!;
        const request = tail
            .then(() => load(record))
            .then(() => {
                requests.delete(record.item.id);
            });
        requests.set(record.item.id, request);
        tail = request.catch(() => {});
        return request;
    };
}

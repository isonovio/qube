import type { AppItemRecord } from "./item-operations.ts";

export function createMetadataQueue(load: (record: AppItemRecord) => Promise<void>): (record: AppItemRecord, retry?: boolean) => Promise<void> {
    const requests = new Map<string, Promise<void>>();
    let tail = Promise.resolve();
    return (record, retry = false) => {
        if (!retry && requests.has(record.item.id)) return requests.get(record.item.id)!;
        const request = tail.then(() => load(record));
        requests.set(record.item.id, request);
        tail = request.catch(() => {});
        return request;
    };
}

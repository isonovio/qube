import { itemKey } from "../../../data/models/item.ts";
import type { ItemRecord } from "../../../data/storage/access.ts";

export function createMetadataQueue(load: (record: Pick<ItemRecord, "identity">) => Promise<void>): (record: Pick<ItemRecord, "identity">, retry?: boolean) => Promise<void> {
    const requests = new Map<string, Promise<void>>();
    let tail = Promise.resolve();
    return (record, retry = false) => {
        if (!retry && requests.has(itemKey(record.identity))) return requests.get(itemKey(record.identity))!;
        const request = tail
            .then(() => load(record))
            .then(() => {
                requests.delete(itemKey(record.identity));
            });
        requests.set(itemKey(record.identity), request);
        tail = request.catch(() => {});
        return request;
    };
}

import { itemKey } from "../../../data/models/item.ts";
import type { AppItemRecord } from "../../../data/models/item.ts";

export function createMetadataQueue(load: (record: Pick<AppItemRecord, "identity">) => Promise<void>): (record: Pick<AppItemRecord, "identity">, retry?: boolean) => Promise<void> {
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

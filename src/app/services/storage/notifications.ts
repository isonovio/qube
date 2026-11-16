import type { CommittedUpdate } from "../../../data/library/changes.ts";
import type { Storage } from "../../../data/library/access.ts";

const listeners = new Set<(update: CommittedUpdate | null) => void>();
let channel: BroadcastChannel | undefined;
let latestRevision = 0;

export function subscribeLibraryChanges(listener: (update: CommittedUpdate | null) => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function publish(update: CommittedUpdate | null): void {
    if (update) latestRevision = Math.max(latestRevision, update.revision);
    for (const listener of listeners) {
        try {
            listener(update ? structuredClone(update) : null);
        } catch (cause) {
            console.error("Library update listener failed", cause);
        }
    }
}

export function publishCommittedUpdate(update: CommittedUpdate): void {
    publish(update);
    try {
        channel?.postMessage(update);
    } catch (cause) {
        console.error("Library notification failed", cause);
    }
}

export function startStorageNotifications(storage: () => Promise<Storage>): () => void {
    channel = new BroadcastChannel("qube:commits");
    channel.onmessage = (event: MessageEvent<CommittedUpdate>) => {
        const update = event.data;
        if (!Number.isSafeInteger(update?.revision) || update.revision < 1) return;
        for (const changes of [update.items, update.feeds, update.accounts, update.categories]) {
            if (!Array.isArray(changes?.upserts) || !Array.isArray(changes?.deleted) || !changes.deleted.every((id) => typeof id === "string")) return;
        }
        publish(update);
    };
    let stopped = false;
    async function recover(): Promise<void> {
        try {
            const revision = await (await storage()).revision();
            if (!stopped && revision !== latestRevision) {
                latestRevision = revision;
                publish(null);
            }
        } catch (cause) {
            console.error("Could not check library revision", cause);
        }
    }
    const timer = setInterval(() => void recover(), 60000);
    const visible = () => {
        if (document.visibilityState === "visible") void recover();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
        stopped = true;
        clearInterval(timer);
        document.removeEventListener("visibilitychange", visible);
        channel?.close();
        channel = undefined;
    };
}

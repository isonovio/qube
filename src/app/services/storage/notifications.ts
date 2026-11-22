import { minute } from "#src/data/duration.ts";
import type { Storage } from "#src/data/library/access.ts";
import type { CommittedUpdate } from "#src/data/library/changes.ts";

import { committedUpdateSchema } from "./notification-schema.ts";

// A null update means commits were missed: reload a snapshot.
export type CommitListener = (update: CommittedUpdate | null) => void;

export interface CommitNotifications {
    subscribe(listener: CommitListener): () => void;
    publish(update: CommittedUpdate): void;
    start(): void;
    dispose(): void;
}

export function createCommitNotifications(storage: () => Promise<Pick<Storage, "revision">>): CommitNotifications {
    const listeners = new Set<CommitListener>();
    let channel: BroadcastChannel | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let latestRevision = 0;
    let running = false;

    function deliver(update: CommittedUpdate | null): void {
        if (update) latestRevision = Math.max(latestRevision, update.revision);
        for (const listener of listeners) {
            try {
                listener(update ? structuredClone(update) : null);
            } catch (cause) {
                console.error("Library update listener failed", cause);
            }
        }
    }

    async function recover(): Promise<void> {
        try {
            const revision = await (await storage()).revision();
            if (running && revision !== latestRevision) {
                latestRevision = revision;
                deliver(null);
            }
        } catch (cause) {
            console.error("Could not check library revision", cause);
        }
    }

    function recoverWhenVisible(): void {
        if (document.visibilityState === "visible") void recover();
    }

    return {
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        publish(update) {
            deliver(update);
            try {
                channel?.postMessage(update);
            } catch (cause) {
                console.error("Library notification failed", cause);
            }
        },
        start() {
            running = true;
            channel = new BroadcastChannel("qube:commits");
            channel.onmessage = (event: MessageEvent<unknown>) => {
                const parsed = committedUpdateSchema.safeParse(event.data);
                if (parsed.success) deliver(parsed.data);
            };
            timer = setInterval(() => void recover(), minute);
            document.addEventListener("visibilitychange", recoverWhenVisible);
        },
        dispose() {
            running = false;
            clearInterval(timer);
            document.removeEventListener("visibilitychange", recoverWhenVisible);
            channel?.close();
            channel = undefined;
        },
    };
}

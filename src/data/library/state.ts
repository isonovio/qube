import type { Storage } from "./access.ts";
import type { CommittedUpdate } from "./changes.ts";
import { applyCommittedUpdate, type LibraryCollections } from "./collections.ts";

export interface LibraryState {
    ready(): Promise<void>;
    refresh(): Promise<void>;
    dispose(): void;
}

export interface LibraryStateListener {
    changed(collections: LibraryCollections): void;
    failed(error: unknown): void;
}

// Where committed updates arrive from; null means some were missed.
export interface CommitSource {
    subscribe(listener: (update: CommittedUpdate | null) => void): () => void;
}

export function createLibraryState(storage: Storage, listener: LibraryStateListener, commits: CommitSource = storage): LibraryState {
    let current: LibraryCollections | null = null;
    const pending = new Map<number, CommittedUpdate>();
    let loading: Promise<void> | undefined;
    let disposed = false;
    let invalidated = false;

    function flush(): boolean {
        if (!current) return false;
        for (const revision of pending.keys()) if (revision <= current.revision) pending.delete(revision);
        while (pending.has(current.revision + 1)) {
            const update = pending.get(current.revision + 1)!;
            pending.delete(update.revision);
            current = applyCommittedUpdate(current, update);
        }
        listener.changed(current);
        return pending.size > 0;
    }

    function refresh(): Promise<void> {
        if (disposed) return Promise.resolve();
        if (loading) return loading;
        loading = (async () => {
            do {
                invalidated = false;
                const snapshot = await storage.snapshot();
                if (disposed) return;
                current = snapshot;
            } while (flush() || invalidated);
        })()
            .catch((error) => {
                listener.failed(error);
                throw error;
            })
            .finally(() => {
                loading = undefined;
            });
        return loading;
    }

    const unsubscribe = commits.subscribe((update) => {
        if (disposed) return;
        if (!update) invalidated = true;
        else {
            if (current && update.revision <= current.revision) return;
            pending.set(update.revision, update);
        }
        if (loading) return;
        if (update && current && !flush()) return;
        void refresh().catch(() => {});
    });
    return {
        async ready() {
            if (disposed) throw new Error("Library is disposed.");
            if (loading) await loading;
            else if (!current || invalidated || pending.size) await refresh();
        },
        refresh,
        dispose() {
            disposed = true;
            unsubscribe();
            pending.clear();
        },
    };
}

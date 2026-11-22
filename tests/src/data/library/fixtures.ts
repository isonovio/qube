import { after } from "node:test";

import type { Storage } from "#src/data/library/access.ts";
import { emptyLibrary } from "#src/data/library/collections.ts";
import { createLibrary, type Library } from "#src/data/library/library.ts";
import { createLibraryState } from "#src/data/library/state.ts";
import { type LibraryWriter, updateRecords } from "#src/data/library/updates/records.ts";

const clients = new WeakMap<Storage, Library>();
export async function testLibrary(storage: Storage): Promise<Library> {
    let library = clients.get(storage);
    if (!library) {
        let collections = emptyLibrary();
        const state = createLibraryState(storage, {
            changed(next) {
                collections = next;
            },
            failed(error) {
                throw error;
            },
        });
        library = createLibrary({
            get collections() {
                return collections;
            },
            ready: state.ready,
            storage: async () => storage,
        });
        clients.set(storage, library);
        after(() => state.dispose());
    }
    await library.ready();
    return library;
}

export function testWriter(storage: Storage): LibraryWriter {
    return { update: (reconcile) => updateRecords(storage, reconcile) };
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { restoreSnapshot } from "../../../../../src/data/snapshot/library/apply.ts";
import { createSnapshot } from "../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { emptyLibrary } from "../../../../../src/data/library/collections.ts";

test("restore revalidates input before replacement and propagates commit failure", async () => {
    const file = createSnapshot([], crypto.randomUUID(), 1, Date.now()).file;
    let writes = 0;
    const storage = {
        async replace(records: unknown) {
            writes++;
            const { revision, ...empty } = emptyLibrary();
            assert.deepEqual(records, empty);
        },
    };
    await restoreSnapshot(storage, file, []);
    assert.equal(writes, 1);
    file.payload.createdAt++;
    await assert.rejects(restoreSnapshot(storage, file, []), /checksum/);
    assert.equal(writes, 1);
    file.payload.createdAt--;
    await assert.rejects(
        restoreSnapshot(
            {
                async replace() {
                    throw new Error("Transaction aborted");
                },
            },
            file,
            [],
        ),
        /Transaction aborted/,
    );
});

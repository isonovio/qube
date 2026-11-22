import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareRestore } from "../../../../../src/data/snapshot/library/prepare.ts";
import { createSnapshot } from "../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { snapshotRecords } from "../../../../../src/data/snapshot/library/capture.ts";
import { checksum } from "../../../../../src/data/snapshot/format/checksum.ts";
import { emptyLibrary } from "../../../../../src/data/library/collections.ts";
import { createFeedStatus } from "../../../../../src/data/models/feed.ts";
import type { SnapshotValidator } from "../../../../../src/data/snapshot/library/restore.ts";
import { itemRecord } from "../../fixtures.ts";

function file() {
    return createSnapshot(
        snapshotRecords({
            ...emptyLibrary(),
            revision: 100,
            items: [itemRecord()],
            feeds: [
                {
                    identity: { integration: "example", id: "feed" },
                    metadata: { name: "Feed", url: "https://example.com", thumbnailUrl: null },
                    status: { ...createFeedStatus(), categoryId: "category" },
                },
            ],
            accounts: [{ identity: { integration: "example", id: "account" }, metadata: { name: null }, status: { source: { cursor: "saved" } } }],
            categories: [{ id: "category", name: "Category" }],
        }),
        "00000000-0000-0000-0000-000000000000",
        1,
        1234,
    ).file;
}
const validators: SnapshotValidator[] = [{ integration: "example", validate() {} }];

test("restore preparation returns detached collections and preview counts without carrying a local revision", () => {
    const source = file();
    const original = structuredClone(source);
    const prepared = prepareRestore(source, validators);
    assert.deepEqual(prepared.preview, { createdAt: 1234, items: 1, feeds: 1, accounts: 1, categories: 1 });
    assert.equal("revision" in prepared.records, false);
    assert.deepEqual(prepared.records.accounts[0]!.status, { source: { cursor: "saved" } });
    assert.deepEqual(prepared.records.items[0], itemRecord());
    prepared.records.items[0]!.status.state = "watched";
    (prepared.records.accounts[0]!.status as { source: { cursor: string } }).source.cursor = "changed";
    assert.deepEqual(source, original);
    assert.deepEqual(prepareRestore(createSnapshot([], "00000000-0000-0000-0000-000000000000", 1, 100).file, []).records, { items: [], feeds: [], accounts: [], categories: [] });
});

test("restore rejects tampering, increments, unsupported versions/collections, and duplicate records", () => {
    const cases: [string, (source: ReturnType<typeof file>) => void, RegExp][] = [
        [
            "increment",
            (source) => {
                source.payload.kind = "increment";
                source.payload.previousChecksum = "prior";
            },
            /complete snapshot/,
        ],
        [
            "version",
            (source) => {
                source.payload.version = 5;
            },
            /not supported/,
        ],
        [
            "collection",
            (source) => {
                source.payload.records[0]!.collection = "items";
            },
            /Unsupported snapshot collection/,
        ],
        [
            "duplicate",
            (source) => {
                source.payload.records.push(source.payload.records[0]!);
            },
            /duplicate/,
        ],
    ];
    for (const [name, mutate, pattern] of cases) {
        const source = file();
        mutate(source);
        source.checksum = checksum(source.payload);
        assert.throws(() => prepareRestore(source, validators), pattern, name);
    }
    const source = file();
    source.payload.createdAt++;
    assert.throws(() => prepareRestore(source, validators), /checksum/);
});

test("restore checks base shapes, keys, priorities, references, and integration support", () => {
    for (const [mutate, pattern] of [
        [
            (source: ReturnType<typeof file>) => {
                source.payload.records[0]!.id = "wrong";
            },
            /identity/,
        ],
        [
            (source: ReturnType<typeof file>) => {
                source.payload.records[0]!.value = {};
            },
            /Invalid item/,
        ],
        [
            (source: ReturnType<typeof file>) => {
                source.payload.records.pop();
            },
            /Missing feed category/,
        ],
        [
            (source: ReturnType<typeof file>) => {
                (source.payload.records[1]!.value as { status: { priority: number } }).status.priority = 8;
            },
            /priority/,
        ],
    ] as const) {
        const source = file();
        mutate(source);
        source.checksum = checksum(source.payload);
        assert.throws(() => prepareRestore(source, validators), pattern);
    }
    assert.throws(() => prepareRestore(file(), []), /Unsupported snapshot integration/);
    assert.throws(
        () =>
            prepareRestore(file(), [
                {
                    integration: "example",
                    validate() {
                        throw new Error("Unsupported source shape");
                    },
                },
            ]),
        /Unsupported source shape/,
    );
});

test("each integration validates only its own records", () => {
    const source = file();
    source.payload.records.push(...snapshotRecords({ ...emptyLibrary(), items: [itemRecord("other", "other")] }));
    source.checksum = checksum(source.payload);
    const calls: string[] = [];
    prepareRestore(
        source,
        ["example", "other"].map((integration) => ({
            integration,
            validate(records) {
                calls.push(integration);
                for (const record of [...records.items, ...records.feeds, ...records.accounts]) assert.equal(record.identity.integration, integration);
                assert.equal(records.categories.length, 1);
            },
        })),
    );
    assert.deepEqual(calls, ["example", "other"]);
});

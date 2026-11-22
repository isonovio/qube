import assert from "node:assert/strict";
import { test } from "node:test";
import { videoSnapshot } from "../../../../../../integrations/bilibili/api/adapters/video/convert.ts";
import { normalizeVideo } from "../../../../../../integrations/bilibili/api/endpoints/video.ts";
import { videoResponse } from "../../fixtures.ts";

test("video details convert once into a complete snapshot with ordered parts and deduplicated creators", () => {
    const payload = videoResponse();
    const details = normalizeVideo(
        {
            ...payload,
            data: {
                ...payload.data,
                pic: "//example.com/video.jpg",
                staff: [
                    { mid: 123, name: "Owner updated" },
                    { mid: 456, name: "Coauthor", face: "javascript:bad" },
                ],
            },
        },
        "BV1Example",
    );
    const before = structuredClone(details);
    const snapshot = videoSnapshot(details, 2000);
    assert.equal(snapshot.bvid, "BV1Example");
    assert.equal("id" in snapshot, false);
    assert.equal("type" in snapshot, false);
    assert.equal(snapshot.metadata.publishedAt, 1700000000000);
    assert.equal(snapshot.metadata.thumbnailUrl, "https://example.com/video.jpg");
    assert.equal(snapshot.fetchedAt, 2000);
    assert.equal(snapshot.partsComplete, true);
    assert.equal(snapshot.creatorsComplete, true);
    assert.deepEqual(snapshot.parts, [
        { cid: "101", position: 1, title: "First", durationSeconds: 60 },
        { cid: "202", position: 2, title: "Second", durationSeconds: 120 },
    ]);
    assert.deepEqual(
        snapshot.creators.map((creator) => [creator.identity.id, creator.metadata.name, creator.metadata.thumbnailUrl]),
        [
            ["123", "Owner updated", null],
            ["456", "Coauthor", null],
        ],
    );
    assert.deepEqual(details, before);
});

test("missing optional details remain unknown and supported thumbnail URLs are normalized", () => {
    const payload = videoResponse();
    for (const pic of [null, undefined, "invalid", "data:image/png;base64,abcd", 12]) {
        const details = normalizeVideo({ ...payload, data: { ...payload.data, pic, pubdate: null } }, "BV1Example");
        const snapshot = videoSnapshot(details, 2000);
        assert.equal(snapshot.metadata.thumbnailUrl, null);
        assert.equal(snapshot.metadata.publishedAt, null);
    }
    const details = normalizeVideo({ ...payload, data: { ...payload.data, owner: { ...payload.data.owner, face: "//example.com/avatar.jpg" } } }, "BV1Example");
    assert.equal(videoSnapshot(details, 2000).creators[0]?.metadata.thumbnailUrl, "https://example.com/avatar.jpg");
});

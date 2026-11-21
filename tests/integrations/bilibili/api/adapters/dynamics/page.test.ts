import assert from "node:assert/strict";
import { test } from "node:test";
import { dynamicsVideos } from "../../../../../../integrations/bilibili/api/adapters/dynamics/page.ts";
import { videoKey } from "../../../../../../integrations/bilibili/data/models/video.ts";
test("repeated uploads merge collaborators and retain newest activity without inventing publication", () => {
    const upload = {
        bvid: "BVexample",
        title: "Video",
        thumbnailUrl: "https://example.com/image",
        activityAt: 100,
        creator: { mid: "10", name: "Creator", thumbnailUrl: null },
    };
    const videos = dynamicsVideos(
        {
            ids: ["1", "2"],
            nextOffset: null,
            latestActivityAt: 200,
            videos: [
                upload,
                {
                    ...upload,
                    activityAt: 200,
                    creator: { ...upload.creator, mid: "20" },
                },
            ],
        },
        300,
    );
    assert.equal(videos.length, 1);
    assert.deepEqual(
        videos[0]?.creators.map((creator) => creator.identity.id),
        ["10", "20"],
    );
    assert.equal(videos[0]?.id, videoKey("BVexample"));
    assert.equal(videos[0]?.activityAt, 200);
    assert.equal(videos[0]?.fetchedAt, 300);
    assert.equal(videos[0]?.metadata.publishedAt, null);
    assert.equal(videos[0]?.metadata.thumbnailUrl, upload.thumbnailUrl);
    assert.equal(videos[0]?.partsComplete, false);
    assert.equal(videos[0]?.creatorsComplete, false);
});

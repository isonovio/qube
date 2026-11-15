import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { signWbi } from "../../../../integrations/bilibili/apis/wbi.ts";

test("WBI signs sorted, sanitized, percent-encoded values", () => {
    const keys =
        "7cd084941338484aae1ad9425b84077c4932caff0ff746eab6f01bf08b70ac45";
    const query = "bar=hello%20world&foo=%E4%B8%AD&wts=1702204169";
    const mixin = "ea1db124af3c7062474693fa704f4ff8";
    const digest = createHash("md5")
        .update(query + mixin)
        .digest("hex");
    assert.equal(
        signWbi({ foo: "中!()'*", bar: "hello world" }, keys, 1702204169),
        `${query}&w_rid=${digest}`,
    );
    assert.throws(() => signWbi({}, "bad", 0), /keys/);
});

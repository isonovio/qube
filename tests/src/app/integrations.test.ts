import assert from "node:assert/strict";
import { test } from "node:test";
import { itemIntegrations } from "../../../src/app/integrations.ts";
import { snapshot, status } from "../../integrations/bilibili/fixtures.ts";

test("registered integration reconciles metadata and stored status without a computed status layer", () => {
    const fetched = snapshot();
    const integration = itemIntegrations[fetched.type];
    const item = integration.reconcileMetadata(null, fetched);
    const previous = status(item);
    previous.watched = true;
    previous.ignored = true;
    fetched.fetchedAt = 2000;
    fetched.parts.push({ identifier: "303", position: 3, title: "Added", durationSeconds: 30 });
    const refreshed = integration.reconcileMetadata(item, fetched);
    const result = integration.reconcileStatus(previous, status(refreshed), refreshed);
    assert.equal(result.watched, false);
    assert.equal(result.ignored, true);
    assert.equal(result.parts["303"], undefined);
    assert.deepEqual(Object.keys(integration).sort(), ["reconcileMetadata", "reconcileStatus"]);
});

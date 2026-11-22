import assert from "node:assert/strict";
import { test } from "node:test";
import { createJobControl } from "../../../../../src/app/services/jobs/control.ts";
import { jobs } from "../../../../../src/app/services/jobs/state.svelte.ts";

test("stop requests keep the job visible until finish and survive completion reporting", () => {
    const job = createJobControl("cancel-test");
    job.start("Loading", true);
    jobs["cancel-test"]!.stop!();
    assert.equal(job.shouldStop(), true);
    assert.equal(jobs["cancel-test"]!.label, "Loading");
    assert.equal(jobs["cancel-test"]!.stop, undefined);
    job.progress("Finishing request");
    assert.equal(jobs["cancel-test"]!.label, "Finishing request");
    job.finish();
    assert.equal(jobs["cancel-test"], undefined);
    assert.equal(job.shouldStop(), true);
    job.start("Next operation", false);
    assert.equal(job.shouldStop(), false);
    assert.equal(jobs["cancel-test"]!.stop, undefined);
    job.dispose();
});

test("disposal is terminal even when an in-flight operation reports progress or finishes", () => {
    const job = createJobControl("dispose-test");
    job.start("Loading", true);
    job.dispose();
    job.progress("Late progress");
    job.finish();
    job.start("Late start", true);
    assert.equal(job.disposed(), true);
    assert.equal(job.shouldStop(), true);
    assert.equal(jobs["dispose-test"], undefined);
});

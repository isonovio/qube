import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { compileModule } from "svelte/compiler";

const stateUrl = new URL("../../../../../src/app/services/jobs/state.svelte.ts", import.meta.url).href;
const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (url !== stateUrl) return result;
        const source = stripTypeScriptTypes(String(result.source));
        return { ...result, format: "module", source: compileModule(source, { filename: "state.svelte.js", generate: "server" }).js.code };
    },
});
const { createJobControl } = await import("../../../../../src/app/services/jobs/control.ts");
const { jobs } = await import("../../../../../src/app/services/jobs/state.svelte.ts");
hooks.deregister();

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

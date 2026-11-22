import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import type { BackupEnvironment } from "#src/app/services/backup/environment.ts";
import type { BackupState } from "#src/app/services/backup/models/state.ts";
import { prepare } from "#src/app/services/backup/planning/prepare.ts";
import { type BackupStatus, disconnectedBackup, startBackups } from "#src/app/services/backup/service.ts";
import type { Storage } from "#src/data/library/access.ts";
import type { CommittedUpdate } from "#src/data/library/changes.ts";
import { applyCommittedUpdate, emptyLibrary } from "#src/data/library/collections.ts";
import { decodeSnapshot } from "#src/data/snapshot/format/codec.ts";
import { chain, fixture as folder } from "#tests/src/app/services/backup/fixtures.ts";
import { itemRecord } from "#tests/src/data/fixtures.ts";

const directory = { name: "Backups" } as FileSystemDirectoryHandle;

// An in-memory library, backup folder and saved connection, with the lock and the open step under the test's control.
function setup(context: TestContext, connected = true) {
    context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    const disk = folder();
    const statuses: BackupStatus[] = [];
    let collections = emptyLibrary();
    let saved: BackupState | null = connected ? { directory, chainId: chain, checkpoint: null, lastSavedAt: null } : null;
    let notify: (update: CommittedUpdate | null) => void = () => {};
    const world = {
        statuses,
        disk: disk.disk,
        planners: 0,
        stoppedPlanners: 0,
        openError: null as Error | null,
        hold: null as Promise<void> | null,
        get saved() {
            return saved;
        },
        get status() {
            return statuses.at(-1)!;
        },
        commit(id: string): void {
            const none = { upserts: [], deleted: [] };
            const update: CommittedUpdate = {
                revision: collections.revision + 1,
                items: { upserts: [itemRecord(id)], deleted: [] },
                feeds: none,
                accounts: none,
                categories: none,
            };
            collections = applyCommittedUpdate(collections, update);
            notify(update);
        },
        async until(condition: () => boolean): Promise<void> {
            for (let turn = 0; turn < 2000 && !condition(); turn++) await new Promise((resolve) => setImmediate(resolve));
            assert.equal(condition(), true, "condition was not reached");
        },
    };
    const environment: BackupEnvironment = {
        state: {
            load: async () => saved,
            save: async (next) => void (saved = next),
            clear: async () => void (saved = null),
        },
        async files() {
            if (world.openError) throw world.openError;
            return disk.files;
        },
        planner() {
            world.planners++;
            return { prepare: async (request) => prepare(request), stop: () => void world.stoppedPlanners++ };
        },
        async exclusive(work) {
            await world.hold;
            return work();
        },
    };
    const storage = { snapshot: async () => collections, revision: async () => collections.revision } as unknown as Storage;
    const connection = {
        storage: async () => storage,
        subscribe(listener: (update: CommittedUpdate | null) => void) {
            notify = listener;
            return () => void (notify = () => {});
        },
    };
    const service = startBackups(connection, (status) => statuses.push(status), environment);
    context.after(service.stop);
    return { ...world, world, service };
}

test("without a saved folder the service reports disconnected and writes nothing", async (context) => {
    const { world } = setup(context, false);
    await world.until(() => world.statuses.length > 0);
    assert.deepEqual(world.status, disconnectedBackup);
    world.commit("a");
    context.mock.timers.tick(1000);
    await world.until(() => world.statuses.length > 1);
    assert.equal(world.disk.size, 0);
});

test("a connected folder gets a full snapshot at once and an increment one second after each commit", async (context) => {
    const { world } = setup(context);
    await world.until(() => world.disk.size === 1 && world.status.run.phase === "idle");
    assert.deepEqual(
        world.statuses.map((status) => status.run.phase),
        ["idle", "running", "running", "idle"],
    );
    assert.equal(world.saved?.checkpoint?.sequence, 1);
    assert.equal(world.status.connection?.lastSavedAt, world.saved?.lastSavedAt);
    assert.notEqual(world.status.connection?.lastSavedAt, null);

    world.commit("a");
    context.mock.timers.tick(999);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(world.disk.size, 1);
    context.mock.timers.tick(1);
    await world.until(() => world.disk.size === 2 && world.status.run.phase === "idle");
    assert.equal(world.saved?.checkpoint?.sequence, 2);
    const written = await decodeSnapshot(world.disk.get(world.saved!.checkpoint!.filename)!);
    assert.equal(written.payload.kind, "increment");
    assert.equal(written.payload.records.length, 1);
    assert.equal(world.planners, 1);
});

test("a failed run reports its error and discards the planner, and the next run a minute later recovers", async (context) => {
    const { world } = setup(context);
    await world.until(() => world.disk.size === 1 && world.status.run.phase === "idle");
    world.openError = new Error("Folder permission is needed. Click Reconnect to resume backups.");
    world.commit("a");
    context.mock.timers.tick(1000);
    await world.until(() => world.status.run.phase === "failed");
    assert.deepEqual(world.status.run, { phase: "failed", message: "Folder permission is needed. Click Reconnect to resume backups." });
    assert.equal(world.stoppedPlanners, 1);
    assert.equal(world.disk.size, 1);

    world.openError = null;
    context.mock.timers.tick(60000);
    await world.until(() => world.disk.size === 2 && world.status.run.phase === "idle");
    assert.equal(world.planners, 2);
    assert.equal(world.saved?.checkpoint?.sequence, 2);
});

test("a commit that arrives while a run holds the lock is backed up by a second run", async (context) => {
    const { world } = setup(context);
    await world.until(() => world.disk.size === 1 && world.status.run.phase === "idle");
    let release!: () => void;
    world.hold = new Promise((resolve) => (release = resolve));
    world.commit("a");
    context.mock.timers.tick(1000);
    await new Promise((resolve) => setImmediate(resolve));
    world.commit("b");
    context.mock.timers.tick(1000);
    world.hold = null;
    release();
    await world.until(() => world.disk.size === 2 && world.status.run.phase === "idle");
    context.mock.timers.tick(1000);
    await world.until(() => world.saved?.checkpoint?.libraryRevision === 2);
    assert.equal(world.status.run.phase, "idle");
});

test("disconnecting forgets the folder at once, and a stopped service stays silent", async (context) => {
    const { world, service } = setup(context);
    await world.until(() => world.disk.size === 1 && world.status.run.phase === "idle");
    await service.disconnect();
    assert.equal(world.saved, null);
    assert.deepEqual(world.status, disconnectedBackup);
    service.stop();
    const seen = world.statuses.length;
    world.commit("a");
    context.mock.timers.tick(61000);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(world.statuses.length, seen);
    assert.equal(world.disk.size, 1);
});

<script lang="ts">
    import Section from "./Section.svelte";
    import { setJob } from "../app/jobs.svelte";
    import { onMount, onDestroy } from "svelte";
    import { startBackups, selectBackupDirectory, clearOldBackups, type BackupStatus } from "../app/backups";
    import { chooseDirectory, folderPickerAvailable } from "../backup/directory";
    import { formatDateTime } from "../app/date";

    let status = $state.raw<BackupStatus>({ directory: null, lastSavedAt: null, busy: false, error: "" });
    let working = $state(false);
    let error = $state("");
    let message = $state("");
    let service: ReturnType<typeof startBackups> | undefined;
    $effect(() => { setJob("backup", working || status.busy ? { label: "Back up library" } : null); });
    onDestroy(() => setJob("backup", null));
    const supported = folderPickerAvailable();

    onMount(() => {
        service = startBackups((next) => { status = next; });
        return () => service?.stop();
    });

    async function select(): Promise<void> {
        working = true;
        error = "";
        message = "";
        try {
            const directory = await chooseDirectory();
            await selectBackupDirectory(directory);
            service?.request();
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === "AbortError")) error = cause instanceof Error ? cause.message : "Could not select backup folder.";
        } finally { working = false; }
    }

    async function reconnect(): Promise<void> {
        if (!status.directory) return;
        working = true;
        error = "";
        try {
            if (await status.directory.requestPermission({ mode: "readwrite" }) !== "granted") throw new Error("Write permission was not granted.");
            service?.request();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not reconnect."; }
        finally { working = false; }
    }

    async function clear(): Promise<void> {
        if (!window.confirm("Delete backups older than the latest snapshot in this Qube backup set? The latest snapshot and all later increments will be kept.")) return;
        working = true;
        error = "";
        message = "";
        try { message = `Removed ${await clearOldBackups()} older backup files.`; }
        catch (cause) { error = cause instanceof Error ? cause.message : "Could not remove older backups."; }
        finally { working = false; }
    }
</script>

<div class="section-stack">
    <Section label="Backup controls">
        <h2>Backup</h2>
        <span aria-label="Backup folder">{status.directory?.name ?? "No folder selected"}</span>
        {#if supported}
            <button disabled={working || status.busy} onclick={select}>{status.directory ? "Change folder" : "Choose folder"}</button>
            {#if status.directory}
                <button disabled={working || status.busy} onclick={reconnect}>Reconnect</button>
                <button disabled={working || status.busy || status.lastSavedAt === null} onclick={clear}>Clear older backups</button>
            {/if}
            {#if status.lastSavedAt !== null}<span>Last backup: {formatDateTime(status.lastSavedAt)}</span>{/if}
        {/if}
    </Section>
    {#if !supported}<p>Folder access is unavailable. In Brave, open <code>brave://flags/#file-system-access-api</code>, enable File System Access API, then relaunch the browser.</p>{/if}
    {#if message}<p role="status">{message}</p>{/if}
    {#if error || status.error}<p role="alert">{error || status.error}</p>{/if}
</div>

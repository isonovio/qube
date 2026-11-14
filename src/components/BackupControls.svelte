<script lang="ts">
    import { onMount } from "svelte";
    import { startBackups, selectBackupDirectory, clearOldBackups, type BackupStatus } from "../app/backups";
    import { chooseDirectory, folderPickerAvailable } from "../backup/directory";
    import { formatDateTime } from "../app/date";

    let status = $state.raw<BackupStatus>({ directory: null, lastSavedAt: null, busy: false, error: "" });
    let working = $state(false);
    let error = $state("");
    let message = $state("");
    let service: ReturnType<typeof startBackups> | undefined;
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

<details class="w-full">
    <summary class="cursor-pointer">Backups{status.error ? " · Needs attention" : status.directory ? ` · ${status.directory.name}` : ""}</summary>
    <div class="flex flex-col gap-2 pt-2">
        {#if supported}
            <div class="flex flex-wrap items-center gap-2">
                <button disabled={working || status.busy} onclick={select}>{status.directory ? "Change backup folder" : "Choose backup folder"}</button>
                {#if status.directory}
                    <button disabled={working || status.busy} onclick={reconnect}>Reconnect</button>
                    <button disabled={working || status.busy || status.lastSavedAt === null} onclick={clear}>Delete backups older than latest snapshot</button>
                {/if}
                {#if working || status.busy}<span role="status">Working…</span>{/if}
            </div>
            <p class="text-sm">Changes are backed up automatically in “Qube backups” inside your chosen folder, with a full snapshot daily while Qube is open.</p>
            {#if status.lastSavedAt !== null}<p class="text-sm">Last backup: {formatDateTime(status.lastSavedAt)}</p>{/if}
        {:else}
            <p>Folder access is unavailable. In Brave, open <code>brave://flags/#file-system-access-api</code>, enable File System Access API, then relaunch the browser.</p>
        {/if}
        {#if message}<p role="status">{message}</p>{/if}
        {#if error || status.error}<p role="alert">{error || status.error}</p>{/if}
    </div>
</details>

<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import Section from "./Section.svelte";
    import { createBackupControl } from "../controls/backup.svelte";
    import { formatDateTime } from "../app/date";

    const control = createBackupControl();
    onMount(control.start);
    onDestroy(control.dispose);
</script>

<div class="section-stack">
    <Section label="Backup controls">
        <h2>Backup</h2>
        <span aria-label="Backup folder">{control.status.directory?.name ?? "No folder selected"}</span>
        {#if control.supported}
            <button disabled={control.working || control.status.busy} onclick={control.select}>{control.status.directory ? "Change folder" : "Choose folder"}</button>
            {#if control.status.directory}
                <button disabled={control.working || control.status.busy} onclick={control.reconnect}>Reconnect</button>
                <button disabled={control.working || control.status.busy || control.status.lastSavedAt === null} onclick={control.clear}>Clear older backups</button>
            {/if}
            {#if control.status.lastSavedAt !== null}<span>Last backup: {formatDateTime(control.status.lastSavedAt)}</span>{/if}
        {/if}
    </Section>
    {#if !control.supported}<p>Folder access is unavailable. In Brave, open <code>brave://flags/#file-system-access-api</code>, enable File System Access API, then relaunch the browser.</p>{/if}
    {#if control.message}<p role="status">{control.message}</p>{/if}
    {#if control.error || control.status.error}<p role="alert">{control.error || control.status.error}</p>{/if}
</div>

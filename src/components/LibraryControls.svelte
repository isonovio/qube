<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import Section from "./Section.svelte";
    import { createBilibiliControl } from "../controls/bilibili.svelte";

    interface Props { changed: () => Promise<void>; busy?: boolean }
    let { changed, busy = $bindable(false) }: Props = $props();
    const control = createBilibiliControl(() => changed(), () => busy, (value) => { busy = value; });
    onMount(control.start);
    onDestroy(control.dispose);
</script>

<div class="section-stack">
    <Section label="Bilibili controls">
        <h2>Bilibili</h2>
        <button disabled={busy} onclick={() => control.load("refresh")}>Refresh updates</button>
        <button disabled={busy} onclick={() => control.load("recent")}>Load history</button>
        <button disabled={busy} onclick={() => control.load("resume")}>Load older history</button>
        <button disabled={busy} onclick={() => control.load("all")}>Load all history</button>
        <button disabled={busy} onclick={() => control.load("feeds")}>Load followed feeds</button>
    </Section>
    {#if control.pending}
        <Section label="Confirm account">
            <span>Add Bilibili account {control.pending.name ?? ""} ({control.pending.id}) to this library?</span>
            <button disabled={busy} onclick={control.confirm}>Confirm</button>
            <button disabled={busy} onclick={control.cancel}>Cancel</button>
        </Section>
    {/if}
    {#if control.error}<p role="alert">{control.error}</p>{/if}
</div>

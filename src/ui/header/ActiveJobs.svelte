<script lang="ts">
    import type { ActiveJob } from "#src/app/services/jobs/state.svelte.ts";
    import Section from "#src/ui/shared/Section.svelte";
    interface Props {
        jobs: readonly ActiveJob[];
    }
    let { jobs }: Props = $props();
</script>

<section class="flex w-full min-w-0 flex-col gap-2 absolute inset-0 overflow-y-auto overscroll-contain p-0.5 text-right wrap-anywhere" aria-label="Active jobs" aria-live="polite">
    {#each jobs as job (job.id)}<Section class="justify-end"
            ><span>{job.label}</span>{#if job.stop}<button class="underline decoration-dotted decoration-gray-400 underline-offset-4" onclick={job.stop}>Stop</button>{/if}</Section
        >{/each}
</section>

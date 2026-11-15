<script lang="ts">
    import Section from "../shared/Section.svelte";
    import type { JobModel } from "../../app/contracts/dashboard";
    interface Props {
        jobs: readonly JobModel[];
    }
    let { jobs }: Props = $props();
</script>

<section class="section-stack active-jobs" aria-label="Active jobs" aria-live="polite">
    {#each jobs as job (job.id)}<Section
            ><span>{job.label}</span>{#if job.stop}<button onclick={job.stop}>Stop</button>{/if}</Section
        >{/each}
</section>

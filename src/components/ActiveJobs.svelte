<script lang="ts">
    import Section from "./Section.svelte";
    import { jobs } from "../app/jobs.svelte";
</script>

<section class="section-stack active-jobs" aria-label="Active jobs" aria-live="polite">
    {#each Object.entries(jobs) as [id, job] (id)}
        <Section><span>{job.label}</span>{#if job.stop}<button onclick={job.stop}>Stop</button>{/if}</Section>
    {/each}
</section>

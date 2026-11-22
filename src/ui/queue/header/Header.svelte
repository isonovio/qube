<script lang="ts">
    import type { QueueHeaderViewModel } from "#src/app/presentation/queue/header/model.ts";
    import ControlGroup from "#src/ui/shared/ControlGroup.svelte";
    import Section from "#src/ui/shared/Section.svelte";
    interface Props {
        model: QueueHeaderViewModel;
    }
    let { model }: Props = $props();
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
    {#each model.sections as section (section.id)}
        {#if section.kind === "title"}
            <Section class="pl-2 pb-3">
                {#if section.thumbnailUrl}<img src={section.thumbnailUrl} alt="" class="size-10 shrink-0 rounded-full object-cover" />{/if}
                <h2 class="text-lg font-semibold">
                    {#if section.url}<a class="underline decoration-dotted decoration-gray-400 underline-offset-4" href={section.url} target="_blank" rel="noreferrer"
                            >{section.title}</a
                        >{:else}{section.title}{/if}
                </h2>
            </Section>
        {:else}
            <ControlGroup group={section.group} />
        {/if}
    {/each}
</div>

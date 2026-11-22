<script lang="ts">
    import type { Control } from "#src/app/contracts/controls.ts";

    import Action from "./Action.svelte";
    interface Props {
        control: Control;
    }
    let { control }: Props = $props();
</script>

{#if control.kind === "action"}
    <Action {control} />
{:else if control.kind === "text"}
    <span>{control.text}</span>
{:else if control.kind === "input"}
    <input
        type={control.inputType ?? "text"}
        title={control.description}
        class="min-w-0 flex-1 rounded-none border-0 border-b border-dotted border-gray-400 p-0 ps-2"
        aria-label={control.label}
        placeholder={control.placeholder}
        value={control.value}
        disabled={!control.available}
        oninput={(event) => control.kind === "input" && control.change(event.currentTarget.value)}
        onkeydown={(event) => {
            if (event.key === "Enter" && !event.isComposing && control.kind === "input" && control.submit) {
                event.preventDefault();
                void control.submit();
            }
        }}
    />
{:else}
    <label class="flex items-center gap-2"
        ><input
            type="checkbox"
            role="switch"
            checked={control.checked}
            onchange={(event) => control.kind === "toggle" && control.change(event.currentTarget.checked)}
        />{control.label}</label
    >
{/if}

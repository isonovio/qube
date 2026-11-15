<script lang="ts">
    import type { Control } from "../../app/contracts/controls";
    interface Props {
        control: Control;
    }
    let { control }: Props = $props();
</script>

{#if control.kind === "action"}
    <button disabled={!control.available} aria-pressed={control.selected} title={control.title} onclick={() => control.kind === "action" && control.run()}>{control.label}</button>
{:else if control.kind === "text"}
    <span>{control.text}</span>
{:else if control.kind === "input"}
    <input
        type={control.inputType ?? "text"}
        title={control.description}
        class="control-input min-w-0 flex-1"
        aria-label={control.label}
        placeholder={control.placeholder}
        value={control.value}
        disabled={!control.available}
        oninput={(event) => control.kind === "input" && control.change(event.currentTarget.value)}
        onkeydown={(event) => {
            if (event.key === "Enter" && control.kind === "input" && control.submit) {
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

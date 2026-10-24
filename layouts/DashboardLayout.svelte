<script lang="ts">
  import type { Snippet } from 'svelte';
  import DashboardHeader from '../components/DashboardHeader.svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="min-h-screen bg-canvas font-sans text-ink">
  <div class="mx-auto max-w-260 px-[clamp(20px,5vw,56px)] py-8">
    <DashboardHeader />
    <main class="mt-8 min-[481px]:mt-13">
      {@render children()}
    </main>
  </div>
</div>

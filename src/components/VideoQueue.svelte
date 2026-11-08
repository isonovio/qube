<script lang="ts">
  import EmptyQueue from './EmptyQueue.svelte';
</script>

<section aria-labelledby="queue-title">
  <div class="flex items-end justify-between gap-4">
    <div>
      <p class="mb-3 text-[11px] font-bold tracking-[2px]">YOUR QUEUE</p>
      <h1 id="queue-title" class="text-4xl font-[650] tracking-[-1px]">Up next</h1>
    </div>
    <span class="text-sm text-muted">Newest first</span>
  </div>
  <p class="mt-3.5 mb-7.5 leading-relaxed text-muted">
    Unwatched videos from your priority 1 and 2 subscriptions.
  </p>
  <EmptyQueue />
</section>

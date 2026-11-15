<script lang="ts">
    import type { BilibiliUp } from "../models/feed";

    interface Props {
        feed: BilibiliUp;
    }
    let { feed }: Props = $props();
</script>

<a class="hover:text-accent hover:underline" href={feed.metadata.url} target="_blank" rel="noreferrer">{feed.metadata.name}</a>
<span class="text-muted"> · {feed.mid}</span>

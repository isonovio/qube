<script lang="ts">
    import type { BilibiliUp } from "../models/feed";
    import { feedViews } from "./views";

    interface Props {
        feed: BilibiliUp;
    }
    let { feed }: Props = $props();
    const View = $derived(feedViews[feed.type]);
</script>

<View {feed} />

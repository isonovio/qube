<script lang="ts">
    import type { AppFeed } from "../data/types";
    import { feedViews } from "./views";

    interface Props {
        feed: AppFeed;
    }
    let { feed }: Props = $props();
    const View = $derived(feedViews[feed.type]);
</script>

<View {feed} />

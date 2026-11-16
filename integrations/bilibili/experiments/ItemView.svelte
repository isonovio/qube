<script lang="ts">
    import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video";
    import View from "../components/BilibiliVideoCard.svelte";
    import FeedView from "./FeedView.svelte";

    interface Props {
        item: BilibiliVideoMetadata;
        status: BilibiliVideoStatus;
    }
    let { item, status }: Props = $props();
</script>

<View {item} {status}>
    {#snippet renderFeed(feed)}
        <FeedView {feed} />
    {/snippet}
</View>

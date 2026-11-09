<script lang="ts">
    import type { AppItem, AppItemStatus } from "./integrations";
    import { itemViews } from "./views";
    import FeedView from "./FeedView.svelte";

    interface Props {
        item: AppItem;
        status: AppItemStatus;
    }
    let { item, status }: Props = $props();
    const View = $derived(itemViews[item.type]);
</script>

<View {item} {status}>
    {#snippet renderFeed(feed)}
        <FeedView {feed} />
    {/snippet}
</View>

import { feedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

import type { LibraryWriter, RecordUpdates } from "./records.ts";

async function categoryName(records: RecordUpdates, name: string, id?: string): Promise<string> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Enter a category name.");
    if (trimmed.toLowerCase() === "unassigned") throw new Error("Unassigned is reserved for feeds without a category.");
    if ((await records.categories()).some((category) => category.id !== id && category.name.toLowerCase() === trimmed.toLowerCase())) {
        throw new Error("A category with this name already exists.");
    }
    return trimmed;
}

export async function addCategory(library: LibraryWriter, name: string): Promise<FeedCategory> {
    return library.update(async (records) => {
        const category = {
            id: crypto.randomUUID(),
            name: await categoryName(records, name),
        };
        await records.category(category.id, () => category);
        return category;
    });
}

export async function renameCategory(library: LibraryWriter, id: string, name: string): Promise<void> {
    await library.update(async (records) => {
        await records.category(id, async (previous) => {
            if (!previous) throw new Error("This category no longer exists.");
            return { ...previous, name: await categoryName(records, name, id) };
        });
    });
}

export async function removeCategory(library: LibraryWriter, id: string): Promise<void> {
    await library.update(async (records) => {
        for (const feed of await records.feeds()) {
            if (feed.status.categoryId === id) await records.feed(feedKey(feed.identity), (current) => ({ ...current!, status: { ...current!.status, categoryId: null } }));
        }
        await records.category(id, () => null);
    });
}

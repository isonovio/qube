import type { FeedCategory } from "../models/category.ts";
import type { Storage, ReadAccess } from "../storage/access.ts";

async function categoryName(
    access: ReadAccess,
    name: string,
    id?: string,
): Promise<string> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Enter a category name.");
    if (trimmed.toLowerCase() === "unassigned")
        throw new Error("Unassigned is reserved for feeds without a category.");
    if (
        (await access.loadCategories()).some(
            (category) =>
                category.id !== id &&
                category.name.toLowerCase() === trimmed.toLowerCase(),
        )
    ) {
        throw new Error("A category with this name already exists.");
    }
    return trimmed;
}

export async function addCategory(
    storage: Storage,
    name: string,
): Promise<FeedCategory> {
    return storage.write(async (access) => {
        const category = {
            id: crypto.randomUUID(),
            name: await categoryName(access, name),
        };
        await access.saveCategory(category);
        return category;
    });
}

export async function renameCategory(
    storage: Storage,
    id: string,
    name: string,
): Promise<void> {
    await storage.write(async (access) => {
        if (!(await access.loadCategory(id)))
            throw new Error("This category no longer exists.");
        await access.saveCategory({
            id,
            name: await categoryName(access, name, id),
        });
    });
}

export async function removeCategory(
    storage: Storage,
    id: string,
): Promise<void> {
    await storage.write(async (access) => {
        for (const feed of await access.loadFeeds()) {
            const preferences = await access.loadFeedPreferences(feed.id);
            if (preferences?.categoryId === id)
                await access.saveFeedPreferences({
                    ...preferences,
                    categoryId: null,
                });
        }
        await access.removeCategory(id);
    });
}

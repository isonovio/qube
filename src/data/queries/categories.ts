import type { FeedCategory } from "../models/category.ts";
import type { Storage } from "../storage/access.ts";

export async function loadCategories(
    storage: Storage,
): Promise<FeedCategory[]> {
    return storage.read(async (access) =>
        (await access.loadCategories()).toSorted(
            (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
        ),
    );
}

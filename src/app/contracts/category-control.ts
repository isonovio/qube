import type { FeedCategory } from "../../data/models/feed-category.ts";

export interface CategoryControl {
    newName: string;
    readonly editing: { id: string; name: string } | null;
    readonly saving: boolean;
    readonly error: string;
    save(rename?: boolean): Promise<void>;
    remove(id: string): Promise<void>;
    edit(category: FeedCategory): void;
    cancel(): void;
}

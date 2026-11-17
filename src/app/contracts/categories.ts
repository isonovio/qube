import type { ActionControl, InputControl } from "./controls.ts";

export interface CategoryEntry {
    id: string;
    name: string;
    count?: number;
    select: ActionControl;
    rename?: ActionControl;
    remove?: ActionControl;
}
export interface CategoryModel {
    entries: readonly CategoryEntry[];
    unassigned: CategoryEntry | null;
    create: InputControl;
    save: ActionControl;
    editing: {
        input: InputControl;
        save: ActionControl;
        cancel: ActionControl;
    } | null;
    error: string;
}

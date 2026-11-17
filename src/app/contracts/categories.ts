import type { ActionControl, InputControl } from "./controls.ts";

export interface CategoryEntryViewModel {
    id: string;
    name: string;
    count?: number;
    select: ActionControl;
    rename?: ActionControl;
    remove?: ActionControl;
}
export interface CategoryViewModel {
    entries: readonly CategoryEntryViewModel[];
    unassigned: CategoryEntryViewModel | null;
    create: InputControl;
    save: ActionControl;
    editing: {
        input: InputControl;
        save: ActionControl;
        cancel: ActionControl;
    } | null;
    error: string;
}

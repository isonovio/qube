import type { ActionControl, ControlGroup, ToggleControl } from "./controls.ts";

export interface FilterEntry {
    action: ActionControl;
    count?: number;
}
export interface FilterGroup {
    id: string;
    title: string;
    columns?: number;
    filters: readonly FilterEntry[];
    controls?: readonly ControlGroup[];
    emptyText?: string;
}
export type SidebarEntry = { kind: "filter"; entry: FilterEntry } | { kind: "group"; group: FilterGroup };
export interface SidebarViewModel {
    toggle: ToggleControl;
    entries: readonly SidebarEntry[];
    emptyText: string;
}

import type { ToggleControl } from "./controls.ts";
import type { CategoryModel } from "./categories.ts";
import type { FilterEntry, FilterGroup } from "./filters.ts";

export type SidebarGroup = { kind: "filters"; group: FilterGroup } | { kind: "categories"; id: string; title: string; model: CategoryModel };
export interface SidebarModel {
    toggle: ToggleControl;
    all: FilterEntry | null;
    groups: readonly SidebarGroup[];
    emptyText: string;
}

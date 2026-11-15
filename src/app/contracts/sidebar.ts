import type { ToggleControl } from "./controls.ts";
import type { CategoryModel } from "./categories.ts";
import type { FilterEntry, FilterSection } from "./filters.ts";

export type SidebarSection =
    | { kind: "filters"; section: FilterSection }
    | { kind: "categories"; id: string; title: string; model: CategoryModel };
export interface SidebarModel {
    toggle: ToggleControl;
    all: FilterEntry | null;
    sections: readonly SidebarSection[];
    emptyText: string;
}

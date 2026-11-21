import type { ControlGroup } from "./controls.ts";
import type { QueueViewModel } from "./queue.ts";
import type { SidebarViewModel } from "./sidebar.ts";

export interface JobViewModel {
    id: string;
    label: string;
    stop?: () => void;
}
export interface DashboardController {
    header: readonly ControlGroup[];
    jobs: readonly JobViewModel[];
    sidebar: SidebarViewModel;
    queue: QueueViewModel;
    start(): void;
    dispose(): void;
}

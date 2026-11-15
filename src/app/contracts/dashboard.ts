import type { ControlGroup } from "./controls.ts";
import type { QueueModel } from "./queue.ts";
import type { SidebarModel } from "./sidebar.ts";

export interface JobModel {
    id: string;
    label: string;
    stop?: () => void;
}
export interface DashboardModel {
    header: readonly ControlGroup[];
    jobs: readonly JobModel[];
    sidebar: SidebarModel;
    queue: QueueModel;
    start(): void;
    dispose(): void;
}

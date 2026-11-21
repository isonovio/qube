export interface ControlContext {
    shouldStop(): boolean;
    progress(message: string): void;
}

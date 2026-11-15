export interface ControlContext {
    stopped(): boolean;
    progress(message: string): void;
    changed(): Promise<void>;
}

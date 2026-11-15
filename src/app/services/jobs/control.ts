import { setJob } from "./state.svelte.ts";

export function createJobControl(
    id: string,
    label: (message: string) => string = (message) => message,
) {
    let message = "";
    let running = false;
    let stoppable = false;
    let stopped = false;
    let disposed = false;

    function publish(): void {
        setJob(
            id,
            running && !disposed
                ? {
                      label: label(message),
                      ...(stoppable && !stopped ? { stop } : {}),
                  }
                : null,
        );
    }

    function stop(): void {
        stopped = true;
        publish();
    }

    return {
        start(value: string, canStop: boolean): void {
            stopped = false;
            running = true;
            stoppable = canStop;
            message = value;
            publish();
        },
        progress(value: string): void {
            message = value;
            publish();
        },
        finish(): void {
            running = false;
            publish();
        },
        dispose(): void {
            disposed = true;
            publish();
        },
        stopped: () => stopped || disposed,
        disposed: () => disposed,
    };
}

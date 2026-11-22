import type { Jobs } from "./state.svelte.ts";

type JobPhase = "idle" | "running" | "disposed";

export interface JobControl {
    start(message: string, canStop: boolean): void;
    progress(message: string): void;
    finish(): void;
    dispose(): void;
    shouldStop(): boolean;
    disposed(): boolean;
}

export function createJobControl(jobs: Jobs, id: string, label: (message: string) => string = (message) => message): JobControl {
    let message = "";
    let phase: JobPhase = "idle";
    let canStop = false;
    let stopRequested = false;

    function publish(): void {
        jobs.set(
            id,
            phase === "running"
                ? {
                      label: label(message),
                      ...(canStop && !stopRequested ? { stop } : {}),
                  }
                : null,
        );
    }

    function stop(): void {
        if (phase !== "running" || !canStop) return;
        stopRequested = true;
        publish();
    }

    return {
        start(value: string, allowStop: boolean): void {
            if (phase === "disposed") return;
            stopRequested = false;
            phase = "running";
            canStop = allowStop;
            message = value;
            publish();
        },
        progress(value: string): void {
            message = value;
            publish();
        },
        finish(): void {
            if (phase === "disposed") return;
            phase = "idle";
            publish();
        },
        dispose(): void {
            phase = "disposed";
            publish();
        },
        shouldStop: () => stopRequested || phase === "disposed",
        disposed: () => phase === "disposed",
    };
}

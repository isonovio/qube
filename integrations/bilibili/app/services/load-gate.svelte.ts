import { runExclusive } from "#src/app/services/scheduling/exclusive.ts";

export interface LoadGate {
    readonly busy: boolean;
    run(work: () => Promise<void>, automatic?: boolean): Promise<void>;
}

export function createLoadGate(): LoadGate {
    let busy = $state(false);

    return {
        get busy() {
            return busy;
        },
        async run(work, automatic = false) {
            if (busy) return;
            busy = true;
            try {
                await runExclusive("qube:bilibili:load", work, navigator.locks, automatic);
            } finally {
                busy = false;
            }
        },
    };
}

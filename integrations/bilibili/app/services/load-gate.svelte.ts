import { runExclusive } from "#src/app/services/scheduling/exclusive.ts";

export interface LoadGate {
    readonly busy: boolean;
    // One Bilibili load at a time: ignored while this dashboard is loading, and held across tabs by a Web Lock.
    // When another tab holds the lock, automatic work is skipped and manual work is rejected.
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

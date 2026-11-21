import { runExclusive } from "../../../../src/app/services/scheduling/exclusive.ts";

export async function runBilibiliLoad(operation: () => Promise<void>, automatic: boolean = false): Promise<void> {
    await runExclusive("qube:bilibili:load", operation, navigator.locks, automatic);
}

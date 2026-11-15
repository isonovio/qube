export async function runExclusive(
    name: string,
    operation: () => Promise<void>,
    locks: Pick<LockManager, "request"> = navigator.locks,
    skipIfBusy: boolean = false,
): Promise<void> {
    await locks.request(name, { ifAvailable: true }, async (lock) => {
        if (!lock) {
            if (skipIfBusy) return;
            throw new Error("This operation is running in another Qube tab.");
        }
        await operation();
    });
}

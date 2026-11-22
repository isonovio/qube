export type Job = { label: string; stop?: () => void };

export type ActiveJob = Job & { id: string };

export interface Jobs {
    readonly active: readonly ActiveJob[];
    set(id: string, job: Job | null): void;
}

export function createJobs(): Jobs {
    const jobs = $state<Record<string, Job>>({});

    return {
        get active() {
            return Object.entries(jobs).map(([id, job]) => ({ id, ...job }));
        },
        set(id, job) {
            if (job) jobs[id] = job;
            else delete jobs[id];
        },
    };
}

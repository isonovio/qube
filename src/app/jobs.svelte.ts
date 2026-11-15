export type Job = { label: string; stop?: () => void };
export const jobs = $state<Record<string, Job>>({});

export function setJob(id: string, job: Job | null): void {
    if (job) jobs[id] = job;
    else delete jobs[id];
}

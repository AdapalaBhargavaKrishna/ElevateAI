export type JobsResponse = {
    jobs: { title: string; company: string; location: string; mode: string; description: string;
        source: string; url: string; matchedSkills: string[] }[];
    unavailableSources: string[];
};

export function JobResults({ result }: { result: JobsResponse }) {
    return <div className="space-y-4" aria-live="polite">
        {result.unavailableSources.length > 0 && <p className="text-sm text-muted-foreground">
            {result.unavailableSources.join(', ')} could not refresh. Cached listings are shown when available.
        </p>}
        {result.jobs.length === 0 && <p className="text-muted-foreground">No listings available for these filters.</p>}
        {result.jobs.map(job => <article key={job.url} className="space-y-2 rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold">{job.title}</h2>
            <p className="text-sm text-muted-foreground">{[job.company, job.location, job.mode === 'unspecified' ? '' : job.mode].filter(Boolean).join(' · ')}</p>
            <p className="line-clamp-3 text-sm">{job.description}</p>
            {job.matchedSkills.length > 0 && <p className="text-sm">Matched skills · {job.matchedSkills.join(', ')}</p>}
            <a className="inline-block text-sm font-medium text-primary underline" href={job.url} target="_blank" rel="noopener noreferrer">
                View on {job.source}
            </a>
        </article>)}
    </div>;
}

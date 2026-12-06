import { JobResults, type JobsResponse } from './job-results';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function PublicRemoteJobsPage() {
    let result: JobsResponse | undefined;
    try {
        const origin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const response = await fetch(new URL('/jobs/remote', origin), { signal: AbortSignal.timeout(18000) });
        if (response.ok) result = await response.json();
    } catch { /* The page displays the provider outage below. */ }

    return <div className="elevate-workspace min-h-screen bg-background text-foreground">
        <header className="border-b bg-card">
            <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8" aria-label="Main navigation">
                <Link href="/" className="font-semibold">ElevateAI</Link>
                <Link href="/user/jobs" className="text-sm font-medium text-primary hover:underline">Personalized recommendations</Link>
            </nav>
        </header>
        <main className="mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8">
            <h1 className="text-4xl font-semibold tracking-tight">Remote jobs</h1>
            {result ? <JobResults result={result} /> : <p className="rounded-xl border bg-card p-5 text-muted-foreground">Remote listings are temporarily unavailable.</p>}
        </main>
    </div>;
}

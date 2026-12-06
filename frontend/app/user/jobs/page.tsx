'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '@/app/lib/axios';
import { JobResults, type JobsResponse } from '@/app/jobs/job-results';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowDown, ArrowUpRight, BriefcaseBusiness, Crosshair, Search, SlidersHorizontal } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';

const countries = { in: 'India', us: 'United States', gb: 'United Kingdom', ca: 'Canada',
    au: 'Australia', de: 'Germany', fr: 'France', nl: 'Netherlands', sg: 'Singapore' };

type RoleFit = { title: string; matchedSkills: string[]; skillsToExplore: string[] };

export default function JobsPage() {
    const [result, setResult] = useState<JobsResponse>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [roleFits, setRoleFits] = useState<RoleFit[]>();
    const [roleFitsError, setRoleFitsError] = useState(false);
    const resultsTitle = useRef<HTMLHeadingElement>(null);
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        if (result) resultsTitle.current?.focus();
    }, [result]);

    useEffect(() => {
        const controller = new AbortController();
        api.get<{ roles: RoleFit[] }>('/jobs/role-fits', { signal: controller.signal })
            .then(({ data }) => setRoleFits(data.roles))
            .catch(() => { if (!controller.signal.aborted) setRoleFitsError(true); });
        return () => controller.abort();
    }, []);

    async function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError('');
        setResult(undefined);
        setLoading(true);
        try {
            const { data } = await api.post<JobsResponse>('/jobs/search', {
                country: form.get('country'), mode: form.get('mode'), experience: form.get('experience'),
                skillCoverage: form.has('skillCoverage'),
            });
            setResult(data);
        } catch {
            setError('Job search is temporarily unavailable. Try again shortly.');
        } finally {
            setLoading(false);
        }
    }

    return <div className="mx-auto max-w-7xl space-y-7 px-3 py-5 sm:px-5 lg:py-8">
        <header className="workspace-banner relative isolate overflow-hidden px-6 py-8 sm:px-9 sm:py-10">
            <BriefcaseBusiness aria-hidden="true" className="pointer-events-none absolute -right-3 -top-5 -z-10 size-52 rotate-12 text-white/10 sm:right-5 sm:size-64" strokeWidth={0.75} />
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Job recommendations</h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-indigo-100/85 sm:text-base">Explore roles that fit your skills and find live listings ranked against your profile.</p>
            <div className="mt-6 flex flex-wrap gap-2">
                <Button asChild className="bg-white text-indigo-950 hover:bg-indigo-100"><a href="#job-filters">Find listings <ArrowDown /></a></Button>
                <Button asChild variant="outline" className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                    <Link href="/jobs">Public remote jobs <ArrowUpRight /></Link>
                </Button>
            </div>
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
        <section className="min-w-0 space-y-4" aria-labelledby="role-fits-title" aria-live="polite">
            <div className="space-y-1">
                <h2 id="role-fits-title" className="flex items-center gap-2 text-xl font-semibold"><Crosshair className="size-5 text-primary" /> Roles your skills align with</h2>
                <p className="text-sm text-muted-foreground">Based on skills from your profile and latest resume.</p>
            </div>
            {roleFitsError ? <p className="text-sm text-muted-foreground">Role suggestions are temporarily unavailable.</p>
                : !roleFits ? <p className="text-sm text-muted-foreground">Finding roles for your skills…</p>
                : roleFits.length === 0 ? <p className="text-sm text-muted-foreground">
                    Add more skills in <Link href="/user/myinfo" className="text-primary underline">My Info</Link> or <Link href="/user/resume" className="text-primary underline">analyze your resume</Link> to help us suggest roles.
                </p>
                : <div className="grid gap-3 xl:grid-cols-2">
                    {roleFits.map((role, index) => <motion.article key={role.title}
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: reduceMotion ? 0 : index * 0.055 }}
                        className="space-y-3 rounded-2xl border bg-card p-5 transition-colors hover:border-primary/45">
                        <h3 className="font-semibold">{role.title}</h3>
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground">{role.matchedSkills.length} of {role.matchedSkills.length + role.skillsToExplore.length} listed skills match</p>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                                <div className="h-full rounded-full bg-primary" style={{ width: `${100 * role.matchedSkills.length / (role.matchedSkills.length + role.skillsToExplore.length)}%` }} />
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5" aria-label="Matching skills">
                            {role.matchedSkills.map(skill => <Badge key={skill} variant="secondary">{skill}</Badge>)}
                        </div>
                        {role.skillsToExplore.length > 0 && <p className="text-sm text-muted-foreground">
                            Skills to explore · {role.skillsToExplore.join(', ')}
                        </p>}
                    </motion.article>)}
                </div>}
        </section>
        <form id="job-filters" onSubmit={search} className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-5 lg:sticky lg:top-20">
            <h2 className="flex items-center gap-2 font-semibold"><SlidersHorizontal className="size-4 text-primary" /> Search filters</h2>
            <fieldset disabled={loading} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                <label className="grid gap-2 text-sm">Country
                    <select name="country" className="rounded-md border bg-background p-2">
                        <option value="">All available regions</option>
                        {Object.entries(countries).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                </label>
                <label className="grid gap-2 text-sm">Work mode
                    <select name="mode" className="rounded-md border bg-background p-2">
                        <option value="any">Any</option><option value="remote">Remote</option>
                        <option value="hybrid">Hybrid</option><option value="onsite">On-site</option>
                    </select>
                </label>
                <label className="grid gap-2 text-sm">Experience
                    <select name="experience" className="rounded-md border bg-background p-2">
                        <option value="any">Any</option><option value="entry">Entry level</option>
                        <option value="mid">Mid-level</option><option value="senior">Senior</option>
                    </select>
                </label>
            </fieldset>
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="skillCoverage" defaultChecked /> Prioritize skill overlap
            </label>
            <Button disabled={loading} type="submit" className="w-full"><Search />{loading ? 'Searching…' : 'Search jobs'}</Button>
            <p className="text-xs leading-relaxed text-muted-foreground">All regions includes remote and recently cached country listings. Choose a specific country to search that market.</p>
        </form>
        </div>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {result && <section className="space-y-3" aria-labelledby="job-matches-title">
            <h2 id="job-matches-title" ref={resultsTitle} tabIndex={-1} className="scroll-mt-24 text-xl font-semibold focus:outline-none">
                Job matches <span className="ml-1 text-sm font-normal text-muted-foreground">({result.jobs.length})</span>
            </h2>
            <JobResults result={result} />
        </section>}
    </div>;
}

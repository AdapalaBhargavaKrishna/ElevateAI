'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, FileText, Gauge, Mic, Target } from 'lucide-react';
import { getDashboardReport, type CategoryScore, type DashboardReport } from '@/app/lib/dashboard.api';
import { Button } from '@/components/ui/button';

const actions = [
  { title: 'Resume analysis', text: 'Review and improve your resume.', href: '/user/resume', icon: FileText },
  { title: 'Mock interview', text: 'Practice and get feedback.', href: '/user/interview', icon: Mic },
  { title: 'Career roadmap', text: 'Plan what to learn next.', href: '/user/roadmap', icon: BookOpen },
  { title: 'Job matching', text: 'Explore roles that fit your skills.', href: '/user/jobs', icon: BriefcaseBusiness },
];

const filters = [
  { id: 'all', label: 'All' },
  { id: 'interview', label: 'Interviews' },
  { id: 'resume', label: 'Resume' },
  { id: 'assessment', label: 'Assessments' },
] as const;

type ScoreFilter = 'all' | CategoryScore['source'];

export default function DashboardPage() {
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<ScoreFilter>('all');
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    getDashboardReport().then(data => {
      if (active) setReport(data);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);

  if (failed) return <div className="mx-auto max-w-lg rounded-2xl border bg-card p-8 text-center" role="alert">
    <h1 className="text-xl font-semibold">Dashboard unavailable</h1>
    <p className="mt-2 text-sm text-muted-foreground">We couldn’t load your career progress.</p>
    <Button onClick={() => window.location.reload()} className="mt-4">Retry</Button>
  </div>;

  if (!report) return <div className="mx-auto max-w-7xl space-y-5 p-3 sm:p-5" role="status" aria-label="Loading dashboard">
    <div className="h-64 rounded-3xl bg-muted motion-safe:animate-pulse" />
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {actions.map(action => <div key={action.href} className="h-28 rounded-2xl border bg-card motion-safe:animate-pulse" />)}
    </div>
    <div className="h-52 rounded-2xl border bg-card motion-safe:animate-pulse" />
  </div>;

  const next = report.latestResumeScore === null ? { label: 'Analyze your resume', href: '/user/resume' }
    : report.interviewsCompleted === 0 ? { label: 'Practice an interview', href: '/user/interview' }
    : !report.hasRoadmap ? { label: 'Build your roadmap', href: '/user/roadmap' }
    : { label: 'Explore job matches', href: '/user/jobs' };
  const score = Math.min(100, Math.max(0, report.elevateScore));
  const categoryScores = filter === 'all' ? report.categoryScores : report.categoryScores.filter(item => item.source === filter);
  const metrics = [
    { label: 'Resume score', value: report.latestResumeScore === null ? '—' : report.latestResumeScore + '%', href: '/user/resume', icon: FileText },
    { label: 'Interviews completed', value: report.interviewsCompleted, href: '/user/interview/history', icon: Mic },
    { label: 'Roadmap progress', value: report.hasRoadmap ? report.roadmapProgress + '%' : '—', href: '/user/roadmap', icon: BookOpen },
  ];

  return <div className="mx-auto max-w-7xl space-y-6 p-3 pb-10 sm:p-5">
    <section className="workspace-hero relative isolate grid gap-7 overflow-hidden rounded-3xl border border-[#28463c] bg-[#0c211a] p-6 text-[#edf9f2] sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
      <div className="min-w-0">
        {report.careerGoal && <p className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-[#c4edda]">
          <Target className="size-3.5 shrink-0" /> <span className="truncate">{report.careerGoal}</span>
        </p>}
        <h1 className="max-w-xl break-words text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Welcome back, {report.fullName.split(' ')[0]}.</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-[#bfd4ca]">Pick up where you left off and take the next step toward your target role.</p>
        <Button asChild className="mt-6 h-11 rounded-xl bg-[#a7edcf] px-4 text-[#10271f] hover:bg-[#c8f7e3]">
          <Link href={next.href}>{next.label}<ArrowRight /></Link>
        </Button>
      </div>
      <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-[#142e25]/80 p-4 lg:min-w-60">
        <div className="grid size-[76px] shrink-0 place-items-center rounded-full" style={{ background: 'conic-gradient(#a7edcf ' + score + '%, #34574a 0)' }}>
          <div className="grid size-[64px] place-items-center rounded-full bg-[#122820]">
            <span className="text-2xl font-semibold tabular-nums">{score}</span>
          </div>
        </div>
        <div>
          <p className="font-semibold">ElevateScore</p>
          <p className="mt-1 text-xs text-[#bfd4ca]">Career readiness · out of 100</p>
        </div>
      </div>
    </section>

    <div className="grid gap-3 sm:grid-cols-3">
      {metrics.map(({ label, value, href, icon: Icon }, index) => (
        <motion.div key={href} initial={reducedMotion ? false : { opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.045 }}>
          <Link href={href} className="group flex h-full items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/60 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
          </Link>
        </motion.div>
      ))}
    </div>

    <section aria-labelledby="quick-actions">
      <h2 id="quick-actions" className="mb-3 text-xl font-semibold">Quick actions</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ title, text, href, icon: Icon }) => <Link key={href} href={href}
          className="group flex items-start gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/55 hover:bg-accent/40">
          <Icon className="mt-0.5 size-[18px] shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p>
          </div>
          <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5" />
        </Link>)}
      </div>
    </section>

    <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Gauge className="size-4 text-primary" /> Performance</h2>
          <Button asChild variant="ghost" size="sm"><Link href="/user/analytics">View analytics<ArrowUpRight /></Link></Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1 rounded-xl bg-muted/60 p-1" role="group" aria-label="Filter performance">
          {filters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
            className={'rounded-lg px-2.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring ' + (filter === item.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            {item.label}
          </button>)}
        </div>
        <div className="mt-5 space-y-4" aria-live="polite">
          {categoryScores.length ? categoryScores.map(item => (
            <div key={item.source + item.category}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-medium">{item.category}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{item.avgScore}/100</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.div initial={reducedMotion ? false : { width: 0 }} animate={{ width: item.avgScore + '%' }}
                  className="h-full rounded-full bg-primary" transition={{ duration: reducedMotion ? 0 : 0.35 }} />
              </div>
            </div>
          )) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">No scores for this view yet.</p>}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Recent activity</h2>
        {report.recentActivities.length > 0 ? <ul className="mt-2 divide-y">
          {report.recentActivities.map(activity => <li key={activity.id} className="flex items-center gap-3 py-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary">
              {activity.iconName === 'Mic' ? <Mic className="size-4" /> : <FileText className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">{activity.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{activity.time}</p>
            </div>
            <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium tabular-nums">{activity.score}</span>
          </li>)}
        </ul> : <p className="mt-4 rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Your resume analyses and completed interviews will appear here.</p>}
      </section>
    </div>
  </div>;
}

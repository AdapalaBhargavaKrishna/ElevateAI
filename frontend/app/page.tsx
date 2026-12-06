'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BriefcaseBusiness, ChevronDown, Code2, FileText, Map, MessageSquare, Mic, Moon, Sun } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';

const features = [
  { title: 'Resume analysis', description: 'Get a resume score, see what changed between versions, and check how well your experience matches a job description.', icon: FileText },
  { title: 'Mock interviews', description: 'Practice role-specific questions, get feedback on your answers, and tackle adaptive follow-ups.', icon: Mic },
  { title: 'Job matching', description: 'Find live listings ranked against your profile and see which of your skills match.', icon: BriefcaseBusiness },
  { title: 'Learning roadmaps', description: 'Build a learning plan for your target role and check your progress with phase assessments.', icon: Map },
  { title: 'Coding practice', description: 'Practice JavaScript and Python problems with test cases, hints, and feedback.', icon: Code2 },
  { title: 'Career assistant', description: 'Ask for career advice grounded in your resume, interview feedback, and learning plan.', icon: MessageSquare },
];

const questions = [
  { question: 'Can I practice for different roles?', answer: 'Yes. Choose a target role and experience level, then practice technical, HR, behavioral, system design, or coding questions.' },
  { question: 'How are jobs recommended?', answer: 'ElevateAI filters live postings by location, work mode, and experience, then ranks them against your resume, profile, and interview strengths.' },
  { question: 'Do I need a job description to analyze my resume?', answer: 'You can get resume feedback on its own. Add a job description to see how your resume matches that particular role.' },
];

const previews = [
  { id: 'resume', label: 'Resume', title: 'See what your resume communicates', action: 'Open Resume Analyzer', href: '/user/resume', icon: FileText,
    rows: [{ label: 'Strong evidence', detail: 'Quantified the impact of a database migration.' }, { label: 'Opportunity', detail: 'Show how you tested and deployed your work.' }] },
  { id: 'interview', label: 'Interview', title: 'Practice under realistic conditions', action: 'Open Interview Coach', href: '/user/interview', icon: Mic,
    rows: [{ label: 'Practice question', detail: 'How would you handle retries in a payment service?' }, { label: 'Follow-up', detail: 'How would you prevent a retry from charging twice?' }] },
  { id: 'jobs', label: 'Job matching', title: 'See what connects you to a role', action: 'Explore job recommendations', href: '/user/jobs', icon: BriefcaseBusiness,
    rows: [{ label: 'Example role', detail: 'Backend Developer' }, { label: 'Skills in common', detail: 'Python, SQL, PostgreSQL' }] },
];

export default function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <div className="elevate-workspace min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/" aria-label="ElevateAI home" className="shrink-0">
            <Image src="/logo.png" alt="ElevateAI" width={110} height={34} className="h-8 w-auto invert dark:invert-0" priority />
          </Link>
          <div className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <Link href="/jobs" className="hover:text-foreground">Remote jobs</Link>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" aria-label="Toggle color theme" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
              <Moon className="dark:hidden" /><Sun className="hidden dark:block" />
            </Button>
            <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
            <Button asChild className="hidden sm:inline-flex"><Link href="/signup">Get started</Link></Button>
          </div>
        </nav>
      </header>

      <main>
        <section className="relative isolate overflow-hidden bg-[#071614] text-white">
          <div aria-hidden="true" className="absolute inset-0 -z-10 lg:left-[30%]">
            <Image src="/elevate-hero.png" alt="" fill priority sizes="(min-width: 1024px) 70vw, 100vw"
              className="object-cover object-[58%_center] opacity-60 lg:opacity-100" />
            <div className="absolute inset-0 bg-linear-to-r from-[#071614] via-[#071614]/65 to-transparent" />
            <div className="absolute inset-0 bg-linear-to-t from-[#071614]/80 via-transparent to-transparent lg:from-transparent" />
          </div>
          <div className="mx-auto flex min-h-[600px] max-w-7xl items-center px-5 py-24 sm:px-8 lg:min-h-[690px]">
            <motion.div initial={reducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}
              className="max-w-2xl">
              <h1 className="text-balance text-5xl font-semibold leading-[1.02] !tracking-[-0.06em] sm:text-7xl lg:text-[5.6rem]">
                Prepare for your <span className="block text-[#a7edcf]">next role.</span>
              </h1>
              <p className="mt-6 max-w-md text-base leading-7 text-[#d0dfda] sm:text-lg">
                Improve your resume, practice interviews, and find jobs that match your skills.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-xl bg-[#a7edcf] px-5 text-[#10271f] hover:bg-[#c8f7e3]"><Link href="/signup">Get started <ArrowRight /></Link></Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-xl border-white/25 bg-[#071614]/50 px-5 text-white hover:bg-white/15 hover:text-white">
                  <a href="#workspace-preview">Explore the workspace</a>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="workspace-preview" className="mx-auto grid max-w-7xl scroll-mt-20 items-start gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Inside the workspace</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Explore sample feedback, an interview follow-up, or the skills behind a job match.</p>
          </div>
          <Tabs defaultValue="resume" className="min-w-0 gap-4">
            <TabsList aria-label="Workspace examples" className="grid w-full grid-cols-3">
              {previews.map(item => <TabsTrigger key={item.id} value={item.id} className="px-1 text-xs sm:text-sm">{item.label}</TabsTrigger>)}
            </TabsList>
            {previews.map(({ id, title, icon: Icon, rows, action, href }) => (
              <TabsContent key={id} value={id} className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon className="size-5" /></span>
                  <h3 className="font-semibold">{title}</h3>
                </div>
                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                  {rows.map(row => <div key={row.label} className="rounded-xl border bg-background p-4">
                    <dt className="text-xs font-semibold text-primary">{row.label}</dt>
                    <dd className="mt-2 text-sm leading-6 text-muted-foreground">{row.detail}</dd>
                  </div>)}
                </dl>
                <Button asChild variant="ghost" className="mt-4 gap-2 text-primary"><Link href={href}>{action}<ArrowRight /></Link></Button>
              </TabsContent>
            ))}
          </Tabs>
        </section>

        <section id="features" className="scroll-mt-20 border-y bg-card">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tools for your job search</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ title, description, icon: Icon }) => (
                <article key={title} className="rounded-2xl border bg-background p-5 sm:p-6">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon className="size-5" /></span>
                  <h3 className="mt-4 text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto grid max-w-7xl scroll-mt-20 gap-6 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
          <div className="divide-y rounded-2xl border bg-card">
            {questions.map(({ question, answer }) => (
              <details key={question} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold">
                  {question}<ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm sm:px-8">
          <Link href="/" className="font-semibold">ElevateAI</Link>
          <Link href="/jobs" className="text-muted-foreground hover:text-foreground">Browse remote jobs</Link>
        </div>
      </footer>
    </div>
  );
}

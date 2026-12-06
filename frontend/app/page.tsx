'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BriefcaseBusiness, ChevronDown, Code2, FileText, Map, MessageSquare, Mic, Moon, Sun, Target } from 'lucide-react';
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
  { question: 'Can I base a mock interview on my resume?', answer: 'Yes. Upload your resume to practice questions about your experience, or add a job description to tailor questions to a specific opening.' },
  { question: 'Can I pick up where I left off?', answer: 'You can review saved resume analyses and interview feedback, continue a learning roadmap, and reopen conversations from the assistant’s History panel.' },
];

const landingSections = [
  { href: '#workspace-preview', label: 'Preview' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
];

const steps = [
  { title: 'Choose what to prepare for', detail: 'Start with a target role, a job description, or your current resume. You can start with any of the three.', icon: Target },
  { title: 'Practice and review your feedback', detail: 'Compare your resume to a job description or run a mock interview based on your experience. Use the feedback to decide what to work on next.', icon: Mic },
  { title: 'Put your preparation to work', detail: 'Follow a learning roadmap to strengthen your skills, then explore roles that match them from your signed-in workspace.', icon: Map },
];

const previews = [
  { id: 'resume', label: 'Resume', title: 'See what your resume communicates', action: 'Open Resume Analyzer', href: '/user/resume', icon: FileText,
    rows: [{ label: 'Strong evidence', detail: 'Quantified the impact of a database migration.' }, { label: 'Opportunity', detail: 'Show how you tested and deployed your work.' }] },
  { id: 'interview', label: 'Interview', title: 'Practice under realistic conditions', action: 'Open Interview Coach', href: '/user/interview', icon: Mic,
    rows: [{ label: 'Practice question', detail: 'How would you handle retries in a payment service?' }, { label: 'Follow-up', detail: 'How would you prevent a retry from charging twice?' }] },
  { id: 'jobs', label: 'Job matching', title: 'See what connects you to a role', action: 'Create an account', href: '/signup', icon: BriefcaseBusiness,
    rows: [{ label: 'Example role', detail: 'Backend Developer' }, { label: 'Skills in common', detail: 'Python, SQL, PostgreSQL' }] },
];

export default function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <div className="elevate-workspace min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <nav aria-label="Main navigation" className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-8 md:flex-nowrap">
          <Link href="/" aria-label="ElevateAI home" className="flex h-14 shrink-0 items-center md:h-16">
            <Image src="/logo.png" alt="ElevateAI" width={110} height={34} className="h-8 w-auto invert dark:invert-0" priority />
          </Link>
          <div className="order-3 flex w-full items-center justify-between gap-0.5 overflow-x-auto border-t py-1 md:order-none md:w-auto md:justify-center md:gap-1 md:border-0 md:py-0">
            {landingSections.map(({ href, label }) => <a key={href} href={href}
              className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring sm:px-3 sm:text-sm">
              {label}
            </a>)}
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
        <section className="relative isolate overflow-hidden border-b bg-background">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--color-primary)_17%,transparent),transparent_68%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_1fr] lg:gap-12 lg:py-20">
            <motion.div initial={reducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}
              className="min-w-0">
              <h1 className="text-pretty text-[clamp(2.85rem,6vw,5.75rem)] font-semibold leading-[1.02] !tracking-[-0.065em]">
                Get ready for <span className="text-primary">your next role.</span>
              </h1>
              <p className="mt-5 max-w-lg text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
                Get specific resume feedback, practice for the role you want, and find jobs that match your skills.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-full px-6"><Link href="/signup">Get started <ArrowRight /></Link></Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full bg-card/75 px-6">
                  <a href="#workspace-preview">See an example <ArrowRight /></a>
                </Button>
              </div>
            </motion.div>

            <section id="workspace-preview" aria-labelledby="workspace-preview-title" className="min-w-0 scroll-mt-28 rounded-[1.65rem] border border-[#37564d] bg-[#142a24] p-3 text-[#f4fbf7] shadow-xl shadow-emerald-950/15 sm:p-4">
              <h2 id="workspace-preview-title" className="px-2 pb-3 pt-1 text-sm font-semibold text-[#d2e6dc]">Workspace preview</h2>
              <Tabs defaultValue="resume" className="min-w-0 gap-3">
                <TabsList aria-label="Workspace examples" className="grid h-auto w-full grid-cols-3 gap-1 rounded-xl bg-[#203930] p-1">
                  {previews.map(({ id, label, icon: Icon }) => (
                    <TabsTrigger key={id} value={id} className="min-h-10 gap-1.5 px-1 text-xs text-[#d2e6dc] data-[state=active]:bg-[#baf0d3] data-[state=active]:text-[#132a21] dark:data-[state=active]:bg-[#baf0d3] dark:data-[state=active]:text-[#132a21] sm:text-sm">
                      <Icon className="hidden size-3.5 sm:block" />{label}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {previews.map(({ id, title, rows, action, href }) => (
                  <TabsContent key={id} value={id} className="min-h-60 rounded-2xl bg-card p-4 text-card-foreground sm:p-6">
                    <h3 className="text-lg font-semibold leading-tight">{title}</h3>
                    <dl className="mt-4 divide-y rounded-xl border bg-background">
                      {rows.map(row => <div key={row.label} className="px-3 py-2.5 sm:px-4">
                        <dt className="text-xs font-semibold text-primary">{row.label}</dt>
                        <dd className="mt-1 text-sm leading-5 text-muted-foreground">{row.detail}</dd>
                      </div>)}
                    </dl>
                    <Button asChild variant="ghost" className="mt-3 -ml-2 gap-2 px-2 text-primary"><Link href={href}>{action}<ArrowRight /></Link></Button>
                  </TabsContent>
                ))}
              </Tabs>
            </section>
          </div>
        </section>

        <section id="features" className="scroll-mt-28 border-y bg-card">
          <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:py-16">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tools for your job search</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

        <section id="how-it-works" aria-labelledby="how-it-works-title" className="mx-auto max-w-7xl scroll-mt-28 px-5 py-12 sm:px-8 lg:py-16">
          <div className="rounded-3xl border bg-accent/60 p-5 sm:p-8 lg:p-10">
            <h2 id="how-it-works-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
            <ol className="mt-6 grid gap-3 lg:grid-cols-3">
              {steps.map(({ title, detail, icon: Icon }) => (
                <li key={title} className="rounded-2xl border bg-card p-5 sm:p-6">
                  <Icon className="size-5 text-primary" />
                  <h3 className="mt-3 text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="faq" className="mx-auto grid max-w-7xl scroll-mt-28 gap-6 px-5 pb-12 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:pb-16">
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

        <section aria-labelledby="landing-start-title" className="mx-auto max-w-7xl px-5 pb-12 sm:px-8 lg:pb-16">
          <div className="flex flex-col gap-5 rounded-3xl border border-[#37564d] bg-[#142a24] p-6 text-[#f4fbf7] sm:flex-row sm:items-center sm:justify-between sm:p-9">
            <div>
              <h2 id="landing-start-title" className="text-2xl font-semibold sm:text-3xl">Start with your next interview</h2>
              <p className="mt-2 text-sm leading-6 text-[#d2e6dc]">Create an account to review your resume and practice questions for the role you want.</p>
            </div>
            <Button asChild size="lg" className="w-fit shrink-0 rounded-full bg-[#baf0d3] px-6 text-[#132a21] hover:bg-[#d7fae6]">
              <Link href="/signup">Get started <ArrowRight /></Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm sm:px-8">
          <Link href="/" className="font-semibold">ElevateAI</Link>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-4 gap-y-2 text-muted-foreground">
            {landingSections.map(({ href, label }) => <a key={href} href={href} className="hover:text-foreground">{label}</a>)}
          </nav>
        </div>
      </footer>
    </div>
  );
}

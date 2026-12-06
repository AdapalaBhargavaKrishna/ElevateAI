'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    ArrowUpRight, BarChart3, BriefcaseBusiness, Code2, FileText, Grid2X2,
    LayoutDashboard, Map, MessageSquare, Mic, Settings, TestTube, User,
} from 'lucide-react';
import { useSidebar } from '@/context/SidebarContext';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export const workspaceSections = [
    { label: 'Workspace', items: [
        { to: '/user/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/user/jobs', icon: BriefcaseBusiness, label: 'Jobs' },
        { to: '/user/resume', icon: FileText, label: 'Resume Analyzer' },
        { to: '/user/interview', icon: Mic, label: 'Interview Coach' },
        { to: '/user/roadmap', icon: Map, label: 'Career Roadmap' },
        { to: '/user/analytics', icon: BarChart3, label: 'Analytics' },
    ] },
    { label: 'Tools', items: [
        { to: '/user/assistant', icon: MessageSquare, label: 'AI Assistant' },
        { to: '/user/playground', icon: Code2, label: 'Code Playground' },
        { to: '/user/assessments', icon: TestTube, label: 'Assessments' },
    ] },
    { label: 'Account', items: [
        { to: '/user/profile', icon: User, label: 'Profile' },
        { to: '/user/myinfo', icon: User, label: 'My Info' },
        { to: '/user/settings', icon: Settings, label: 'Settings' },
    ] },
];

export const workspaceLinks = workspaceSections.flatMap(section => section.items);
const pinnedTools = new Set(['dashboard', 'jobs', 'resume', 'interview', 'roadmap', 'assistant']);
const railLinks = workspaceLinks.filter(item => pinnedTools.has(item.to.split('/').at(-1) ?? ''));

export function AppSidebar() {
    const { navigationOpen, setNavigationOpen } = useSidebar();
    const pathname = usePathname();
    const isActive = (to: string) => pathname === to || pathname.startsWith(to + '/');

    return <>
        <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 py-3 pl-3 md:flex">
            <div className="flex w-full flex-col items-center gap-3 rounded-[1.45rem] border border-[#323651] bg-[#171b32] px-1.5 py-3 text-white shadow-lg shadow-black/15 dark:border-white/15 dark:bg-black">
                <Link href="/user/dashboard" aria-label="ElevateAI dashboard" className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/15">
                    <Image src="/favicon.png" alt="" width={26} height={26} className="size-6 object-contain" />
                </Link>
                <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
                    <TooltipProvider delayDuration={150}>
                        <nav aria-label="Pinned tools" className="flex flex-col gap-1.5">
                            {railLinks.map(({ to, label, icon: Icon }) => <Tooltip key={to}>
                                <TooltipTrigger asChild>
                                    <Link href={to} aria-label={label} aria-current={isActive(to) ? 'page' : undefined}
                                        className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${isActive(to) ? 'bg-[#c7baff] text-[#241a49]' : 'text-[#cad0ed] hover:bg-white/10 hover:text-white'}`}>
                                        <Icon className="size-[19px]" />
                                    </Link>
                                </TooltipTrigger>
                                <TooltipContent side="right" sideOffset={13}>{label}</TooltipContent>
                            </Tooltip>)}
                        </nav>
                    </TooltipProvider>
                </div>
                <Button variant="ghost" size="icon" aria-label="Open all tools" title="All tools" onClick={() => setNavigationOpen(true)}
                    aria-expanded={navigationOpen} className="shrink-0 rounded-xl border border-white/15 text-[#e2ddff] hover:bg-white/15 hover:text-white">
                    <Grid2X2 />
                </Button>
            </div>
        </aside>

        <Sheet open={navigationOpen} onOpenChange={setNavigationOpen}>
            <SheetContent side="left" aria-describedby={undefined} className="elevate-workspace feature-workspace w-[min(24rem,95vw)] gap-0 bg-card p-0 text-foreground dark:border-white/15 dark:bg-black">
                <SheetTitle className="flex h-16 shrink-0 items-center gap-3 border-b px-5">
                    <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary"><Grid2X2 className="size-4" /></span>
                    All workspace tools
                </SheetTitle>
                <ScrollArea className="min-h-0 flex-1">
                    <nav aria-label="All workspace tools" className="space-y-5 p-4">
                        {workspaceSections.map(section => <section key={section.label} className="space-y-2">
                            <h2 className="px-1 text-xs font-semibold text-muted-foreground">{section.label}</h2>
                            <div className="grid grid-cols-2 gap-2">
                                {section.items.map(({ to, label, icon: Icon }) => (
                                    <Link key={to} href={to} onClick={() => setNavigationOpen(false)} aria-current={isActive(to) ? 'page' : undefined}
                                        className={`group flex min-h-20 min-w-0 flex-col justify-between gap-2 rounded-xl border p-3 text-sm font-medium hover:border-primary/45 ${isActive(to) ? 'bg-accent text-accent-foreground' : 'bg-background'}`}>
                                        <span className="flex items-center justify-between text-primary">
                                            <Icon className="size-4" /><ArrowUpRight className="size-3.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
                                        </span>
                                        {label}
                                    </Link>
                                ))}
                            </div>
                        </section>)}
                    </nav>
                </ScrollArea>
            </SheetContent>
        </Sheet>
    </>;
}

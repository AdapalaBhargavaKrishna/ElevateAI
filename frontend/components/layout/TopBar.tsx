'use client';

import { ChevronRight, Grid2X2, Moon, Sun, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useSidebar } from '@/context/SidebarContext';
import { api } from '@/app/lib/axios';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { WorkspaceNavigator } from './WorkspaceNavigator';
import { workspaceLinks } from './AppSidebar';

export function TopBar() {
    const { resolvedTheme, setTheme } = useTheme();
    const { navigationOpen, setNavigationOpen } = useSidebar();
    const router = useRouter();
    const pathname = usePathname();
    const pageName = workspaceLinks.find(({ to }) => pathname === to || pathname.startsWith(to + '/'))?.label ?? 'Workspace';

    async function handleLogout() {
        try {
            await api.post('/auth/logout');
            router.replace('/login');
        } catch (error) {
            console.error('Logout failed', error);
        }
    }

    return <header className="sticky top-0 z-30 px-2 pb-1 pt-2 sm:px-4 sm:pt-3 lg:px-6">
        <div className="grid h-14 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-2xl border bg-card/95 px-2 shadow-sm backdrop-blur-md sm:gap-3 sm:px-3 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,24rem)_minmax(0,1fr)] dark:border-white/15 dark:bg-black">
            <div className="flex min-w-0 items-center gap-2">
                <Button variant="outline" size="icon" className="shrink-0 bg-muted md:hidden" onClick={() => setNavigationOpen(true)} aria-label="Open all tools" aria-expanded={navigationOpen}>
                    <Grid2X2 />
                </Button>
                <Link href="/user/dashboard" className="hidden shrink-0 text-sm text-muted-foreground hover:text-foreground xl:inline">Workspace</Link>
                <ChevronRight aria-hidden="true" className="hidden size-3 shrink-0 text-muted-foreground xl:block" />
                <span className="truncate text-sm font-semibold">{pageName}</span>
            </div>
            <WorkspaceNavigator />
            <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
                <Button variant="ghost" size="icon" aria-label="Toggle color theme" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
                    <Moon className="dark:hidden" /><Sun className="hidden dark:block" />
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="rounded-xl border bg-muted" aria-label="Account menu"><User /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="elevate-workspace w-44">
                        <DropdownMenuItem asChild><Link href="/user/profile">Profile</Link></DropdownMenuItem>
                        <DropdownMenuItem asChild><Link href="/user/settings">Settings</Link></DropdownMenuItem>
                        <DropdownMenuItem onClick={handleLogout}>Log out</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    </header>;
}

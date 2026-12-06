'use client';

import React from 'react';
import { AppSidebar } from './AppSidebar';
import { TopBar } from './TopBar';
import { SidebarProvider } from '@/context/SidebarContext';
import { usePathname } from 'next/navigation';

export function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isDashboard = pathname === '/user/dashboard';
    const isAssistant = pathname === '/user/assistant';
    return (
        <SidebarProvider>
            <div className={`elevate-workspace flex min-h-screen bg-background text-foreground ${isDashboard ? '' : 'feature-workspace'}`}>
                <AppSidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                    <TopBar />
                    <main className={`flex-1 p-2 sm:p-4 lg:p-6 ${isAssistant ? 'overflow-visible' : 'overflow-y-auto'}`}>
                        <div className="mx-auto w-full">
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </SidebarProvider>
    );
}

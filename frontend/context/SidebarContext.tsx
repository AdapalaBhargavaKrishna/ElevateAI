'use client';

import React, { createContext, useContext, useState } from 'react';

interface SidebarContextType {
    navigationOpen: boolean;
    setNavigationOpen: (open: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
    const [navigationOpen, setNavigationOpen] = useState(false);

    return <SidebarContext.Provider value={{ navigationOpen, setNavigationOpen }}>
        {children}
    </SidebarContext.Provider>;
}

export function useSidebar() {
    const context = useContext(SidebarContext);
    if (!context) throw new Error('useSidebar must be used within a SidebarProvider');
    return context;
}

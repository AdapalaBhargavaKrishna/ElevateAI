'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { usePathname, useRouter } from 'next/navigation';
import { workspaceSections } from './AppSidebar';

export function WorkspaceNavigator() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(0);
    const router = useRouter();
    const pathname = usePathname();
    const options = useRef<HTMLDivElement>(null);
    const currentQuery = query.trim().toLowerCase();
    const matches = workspaceSections.flatMap(({ label, items }) => items
        .filter(item => `${label} ${item.label} ${item.to}`.toLowerCase().includes(currentQuery))
        .map(item => ({ ...item, section: label })));

    function changeOpen(next: boolean) {
        setOpen(next);
        setQuery('');
        setSelected(0);
    }

    useEffect(() => {
        function shortcut(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                changeOpen(true);
            }
        }
        window.addEventListener('keydown', shortcut);
        return () => window.removeEventListener('keydown', shortcut);
    }, []);

    function navigate(to: string) {
        changeOpen(false);
        router.push(to);
    }

    return <Dialog.Root open={open} onOpenChange={changeOpen}>
        <Dialog.Trigger className="inline-flex h-9 min-w-0 items-center gap-2 rounded-xl border bg-muted px-2.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground lg:w-full" aria-label="Find a tool">
            <Search className="size-4" />
            <span className="hidden flex-1 text-left md:inline">Find a tool</span>
            <kbd className="hidden rounded border bg-card px-1.5 py-0.5 text-[10px] lg:inline">Ctrl K</kbd>
        </Dialog.Trigger>
        <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in motion-reduce:animate-none" />
            <Dialog.Content className="elevate-workspace feature-workspace fixed left-1/2 top-[15%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border bg-card text-foreground shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 motion-reduce:animate-none">
                <Dialog.Title className="sr-only">Find a workspace tool</Dialog.Title>
                <Dialog.Description className="sr-only">Search for a page and press Enter to open it.</Dialog.Description>
                <div className="flex items-center gap-3 border-b px-4">
                    <Search className="size-5 shrink-0 text-primary" />
                    <input autoFocus value={query} aria-label="Search workspace tools" placeholder="Find a workspace tool…"
                        role="combobox" aria-controls="workspace-tool-results" aria-expanded={true}
                        aria-autocomplete="list" aria-activedescendant={matches[selected] ? `workspace-option-${selected}` : undefined}
                        className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none"
                        onChange={event => { setQuery(event.target.value); setSelected(0); }}
                        onKeyDown={event => {
                            if (!matches.length) return;
                            if (event.key === 'Enter') navigate(matches[selected].to);
                            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                event.preventDefault();
                                const offset = event.key === 'ArrowDown' ? 1 : -1;
                                const next = (selected + offset + matches.length) % matches.length;
                                setSelected(next);
                                options.current?.children.item(next)?.scrollIntoView({ block: 'nearest' });
                            }
                        }} />
                    <Dialog.Close className="rounded-md p-2 text-muted-foreground hover:bg-muted" aria-label="Close tool search"><X className="size-4" /></Dialog.Close>
                </div>
                <div id="workspace-tool-results" role="listbox" aria-label="Workspace tools" ref={options} className="max-h-[min(55dvh,24rem)] overflow-y-auto p-2">
                    {matches.map(({ to, label, icon: Icon, section }, index) => (
                        <div key={to} id={`workspace-option-${index}`} role="option" aria-selected={selected === index}
                            onMouseEnter={() => setSelected(index)} onMouseDown={event => event.preventDefault()} onClick={() => navigate(to)}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${selected === index ? 'bg-accent' : ''}`}>
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary"><Icon className="size-4" /></span>
                            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{section}</p></div>
                            {pathname === to ? <span className="text-xs text-muted-foreground">Current page</span> : <ArrowUpRight className="size-4 text-muted-foreground" />}
                        </div>
                    ))}
                </div>
                {matches.length === 0 && <p role="status" className="px-5 pb-5 text-sm text-muted-foreground">No tools match your search.</p>}
            </Dialog.Content>
        </Dialog.Portal>
    </Dialog.Root>;
}

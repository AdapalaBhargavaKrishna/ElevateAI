'use client';

import { useEffect, useState } from 'react';
import { Brain, Pencil, Plus, Trash2 } from 'lucide-react';
import { isAxiosError } from 'axios';
import { api } from '@/app/lib/axios';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

type Entry = { id: string; content: string };
type MemoryState = { memories: Entry[]; limits: { entries: number; characters: number }; usedCharacters: number };

export function SavedMemorySheet({ request, onClose, onSave }: {
    request: { draft?: string } | null;
    onClose: () => void;
    onSave: () => void;
}) {
    const [state, setState] = useState<MemoryState | null>(null);
    const [editor, setEditor] = useState<{ id?: string; content: string } | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [feedback, setFeedback] = useState('');

    useEffect(() => {
        if (!request) return;
        const controller = new AbortController();
        setState(null);
        setEditor(request.draft === undefined ? null : { content: request.draft });
        setDeleteId(null);
        setError('');
        setFeedback('');
        api.get<MemoryState>('/chat/memory', { signal: controller.signal })
            .then(({ data }) => { if (!controller.signal.aborted) setState(data); })
            .catch(() => { if (!controller.signal.aborted) setError('Saved Memory could not be loaded.'); });
        return () => controller.abort();
    }, [request, attempt]);

    const previousLength = state?.memories.find(entry => entry.id === editor?.id)?.content.length ?? 0;
    const charactersLeft = state ? state.limits.characters - state.usedCharacters + previousLength : 0;
    const atEntryLimit = Boolean(state && !editor?.id && state.memories.length >= state.limits.entries);
    const content = editor?.content.trim() ?? '';

    async function mutate(method: 'post' | 'patch' | 'delete', id?: string, value?: string) {
        setBusy(true);
        setError('');
        setFeedback('');
        try {
            const { data } = await api.request<MemoryState>({
                method, url: id ? `/chat/memory/${encodeURIComponent(id)}` : '/chat/memory',
                data: value === undefined ? undefined : { content: value },
            });
            setState(data);
            setEditor(null);
            setDeleteId(null);
            setFeedback(method === 'delete' ? 'Memory deleted.' : 'Memory saved.');
            if (method === 'post') onSave();
        } catch (failure) {
            setError(isAxiosError<{ message?: string }>(failure) && failure.response?.data?.message
                || 'Could not update Saved Memory. Try again.');
        } finally {
            setBusy(false);
        }
    }

    return <Sheet open={request !== null} onOpenChange={open => { if (!open && !busy) onClose(); }}>
        <SheetContent side="right" className="elevate-workspace feature-workspace w-[min(28rem,95vw)] gap-0 bg-card text-foreground">
            <SheetHeader className="border-b pr-12">
                <SheetTitle className="flex items-center gap-2"><Brain className="size-4 text-primary" /> Saved Memory</SheetTitle>
                <SheetDescription>Save preferences for future chats. Deleting chats leaves these entries intact.</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <p role="status" className={feedback ? 'text-sm text-primary' : 'sr-only'}>{feedback}</p>
                {!state ? (error ? <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>
                    : <p role="status" className="text-sm text-muted-foreground">Loading memory…</p>) : <>
                    <div className="rounded-xl border bg-background p-3">
                        <div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
                            <span>{state.memories.length} of {state.limits.entries} entries</span>
                            <span>{state.usedCharacters.toLocaleString()} / {state.limits.characters.toLocaleString()} characters</span>
                        </div>
                        <progress className="mt-2 h-1.5 w-full accent-primary" aria-label="Memory characters used" value={state.usedCharacters} max={state.limits.characters} />
                    </div>
                    {editor ? <form className="space-y-3 rounded-xl border bg-background p-3" onSubmit={event => {
                        event.preventDefault();
                        if (!busy && content && !atEntryLimit && content.length <= charactersLeft) {
                            void mutate(editor.id ? 'patch' : 'post', editor.id, content);
                        }
                    }}>
                        <label htmlFor="saved-memory-content" className="text-sm font-medium">{editor.id ? 'Edit memory' : 'Add memory'}</label>
                        <textarea id="saved-memory-content" rows={4} value={editor.content} disabled={busy} maxLength={state.limits.characters}
                            onChange={event => setEditor({ ...editor, content: event.target.value })}
                            className="w-full rounded-lg border bg-card p-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                            placeholder="I prefer short interview practice sessions." />
                        <p className="text-xs text-muted-foreground">{atEntryLimit || content.length > charactersLeft
                            ? 'Shorten or remove a memory to make room.' : `${charactersLeft - content.length} characters available after saving.`}</p>
                        <div className="flex justify-end gap-2">
                            <Button variant="ghost" type="button" disabled={busy} onClick={() => setEditor(null)}>Cancel</Button>
                            <Button type="submit" disabled={busy || !content || atEntryLimit || content.length > charactersLeft}>Save memory</Button>
                        </div>
                    </form> : <Button variant="outline" disabled={busy || atEntryLimit || charactersLeft === 0}
                        onClick={() => { setDeleteId(null); setEditor({ content: '' }); }}><Plus /> Add memory</Button>}
                    {!editor && (atEntryLimit || charactersLeft === 0) && <p className="text-sm text-muted-foreground">Remove or shorten an entry to make room.</p>}
                    {state.memories.length === 0 && !editor && <p className="text-sm text-muted-foreground">Nothing saved yet.</p>}
                    <ul className="space-y-2">
                        {state.memories.map(entry => <li key={entry.id} className="space-y-2 rounded-xl border bg-background p-3">
                            <p className="whitespace-pre-wrap break-words text-sm">{entry.content}</p>
                            {deleteId === entry.id ? <div className="flex flex-wrap items-center gap-2">
                                <span className="mr-auto text-xs text-muted-foreground">Delete this memory?</span>
                                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setDeleteId(null)}>Cancel</Button>
                                <Button variant="destructive" size="sm" disabled={busy} onClick={() => void mutate('delete', entry.id)}>Delete</Button>
                            </div> : <div className="flex gap-2">
                                <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setDeleteId(null); setEditor(entry); }}><Pencil /> Edit</Button>
                                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setDeleteId(entry.id)}><Trash2 /> Delete</Button>
                            </div>}
                        </li>)}
                    </ul>
                </>}
            </div>
        </SheetContent>
    </Sheet>;
}

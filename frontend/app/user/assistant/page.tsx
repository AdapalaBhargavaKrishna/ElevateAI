'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, ArrowUpRight, BookOpen, Bot, Brain, BriefcaseBusiness, Copy, FileText, History, MessageSquare, Mic, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import toast from 'react-hot-toast';
import { api } from '@/app/lib/axios';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { SavedMemorySheet } from './saved-memory';

const suggestions = [
    { title: 'Prepare for an interview', prompt: 'How should I prepare for a system design interview?', icon: Mic },
    { title: 'Explore career skills', prompt: 'What skills are most in-demand for full-stack roles?', icon: BriefcaseBusiness },
    { title: 'Improve my resume', prompt: 'Help me improve my resume summary', icon: FileText },
    { title: 'Build a practice plan', prompt: 'Create a 30-day interview prep plan', icon: BookOpen },
];

type ChatMessage = { role: 'user' | 'assistant'; content: string };
type ChatSession = { id: string; title: string; updatedAt: string };

function rememberSession(id: string | null) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('chat', id);
    else url.searchParams.delete('chat');
    window.history.replaceState(null, '', url);
}

async function loadTranscript(id: string, signal?: AbortSignal): Promise<ChatMessage[]> {
    const { data } = await api.get<{ messages: ChatMessage[] }>('/chat/history', {
        params: { session_id: id }, signal,
    });
    return data.messages;
}

export default function AssistantPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isStreaming, setIsStreaming] = useState(false);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [isOpeningChat, setIsOpeningChat] = useState(true);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [sessions, setSessions] = useState<ChatSession[] | null>(null);
    const [historyError, setHistoryError] = useState('');
    const [historyAttempt, setHistoryAttempt] = useState(0);
    const [memoryRequest, setMemoryRequest] = useState<{ draft?: string; fromComposer?: boolean } | null>(null);
    const [managingHistory, setManagingHistory] = useState(false);
    const [selectedChats, setSelectedChats] = useState<string[]>([]);
    const [pendingDelete, setPendingDelete] = useState<'all' | 'selected' | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const conversationEnd = useRef<HTMLDivElement>(null);
    const followConversation = useRef(true);
    const composerRef = useRef<HTMLTextAreaElement>(null);
    const reduceMotion = useReducedMotion();
    const hasConversation = messages.some(message => message.role === 'user');

    // Auto-scroll
    useEffect(() => {
        if (hasConversation && followConversation.current) {
            conversationEnd.current?.scrollIntoView({ block: 'end' });
        }
    }, [hasConversation, messages]);

    useEffect(() => {
        function trackScroll() {
            const root = document.documentElement;
            followConversation.current = root.scrollHeight - window.scrollY - window.innerHeight < 100;
        }
        window.addEventListener('scroll', trackScroll, { passive: true });
        return () => window.removeEventListener('scroll', trackScroll);
    }, []);

    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get('chat');
        if (!id) { setIsOpeningChat(false); return; }
        const controller = new AbortController();
        loadTranscript(id, controller.signal).then(transcript => {
            if (controller.signal.aborted) return;
            if (transcript.length) {
                setSessionId(id);
                setMessages(transcript);
            } else {
                rememberSession(null);
                toast.error('That saved chat is unavailable.');
            }
        }).catch(() => {
            if (!controller.signal.aborted) toast.error('Could not restore this chat. Try opening it from History.');
        }).finally(() => {
            if (!controller.signal.aborted) setIsOpeningChat(false);
        });
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!historyOpen) return;
        const controller = new AbortController();
        api.get<{ sessions: ChatSession[] }>('/chat/sessions', { signal: controller.signal })
            .then(({ data }) => { if (!controller.signal.aborted) setSessions(data.sessions); })
            .catch(() => { if (!controller.signal.aborted) setHistoryError('Could not load your saved chats.'); });
        return () => controller.abort();
    }, [historyOpen, historyAttempt]);

    async function openChat(id: string) {
        if (isStreaming || isOpeningChat) return;
        setIsOpeningChat(true);
        setHistoryError('');
        try {
            const transcript = await loadTranscript(id);
            if (!transcript.length) throw new Error('Saved chat unavailable');
            followConversation.current = true;
            setSessionId(id);
            setMessages(transcript);
            setInput('');
            rememberSession(id);
            setHistoryOpen(false);
        } catch {
            toast.error('Could not open this saved chat.');
        } finally {
            setIsOpeningChat(false);
        }
    }

    function newChat() {
        setSessionId(null);
        setMessages([]);
        setInput('');
        rememberSession(null);
        window.scrollTo(0, 0);
        composerRef.current?.focus({ preventScroll: true });
    }

    async function deleteChats() {
        if (!pendingDelete || isDeleting || isStreaming || isOpeningChat) return;
        const all = pendingDelete === 'all';
        const ids = selectedChats;
        setIsDeleting(true);
        try {
            await api.delete('/chat/sessions', { data: all ? { all: true } : { sessionIds: ids } });
            setSessions(current => current?.filter(session => !all && !ids.includes(session.id)) ?? []);
            if (all || (sessionId && ids.includes(sessionId))) newChat();
            setSelectedChats([]);
            setPendingDelete(null);
            setManagingHistory(false);
            toast.success(all ? 'All chats deleted.' : 'Selected chats deleted.');
        } catch {
            toast.error('Could not delete chats. Try again.');
        } finally {
            setIsDeleting(false);
        }
    }

    const sendMessage = async (text: string) => {
        if (!text.trim() || isStreaming || isOpeningChat || isDeleting) return;
        const memoryDraft = text.trim().match(/^(?:please\s+)?remember that\s+([\s\S]+)$/i)?.[1];
        if (memoryDraft) {
            setMemoryRequest({ draft: memoryDraft, fromComposer: true });
            return;
        }
        const userMsg: ChatMessage = { role: 'user', content: text.trim() };
        const activeId = sessionId ?? crypto.randomUUID();
        setIsStreaming(true);
        try {
            await api.post('/chat/save', { session_id: activeId, ...userMsg });
        } catch {
            toast.error('Could not save your message. Try sending it again.');
            setIsStreaming(false);
            return;
        }
        setSessionId(activeId);
        rememberSession(activeId);
        followConversation.current = true;
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        // Add empty assistant bubble
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

        try {
            const token = localStorage.getItem('access_token');
            const response = await fetch(`${api.defaults.baseURL ?? ''}/chat/stream`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({ messages: [...messages, userMsg].slice(-20).map(message => ({
                    ...message, content: message.content.slice(0, 8000),
                })) }),
            });

            if (!response.ok) throw new Error('Stream failed');

            const reader = response.body!.getReader();
            const decoder = new TextDecoder();
            let assistantContent = '';
            let pending = '';
            let completed = false;
            try {
                while (!completed) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    pending += decoder.decode(value, { stream: true });
                    const frames = pending.split('\n\n');
                    pending = frames.pop() ?? '';
                    for (const frame of frames) {
                        if (frame.startsWith('event: error')) throw new Error('Stream failed');
                        if (frame === 'data: [DONE]') {
                            completed = true;
                            break;
                        }
                        if (!frame.startsWith('data: ')) continue;
                        assistantContent += JSON.parse(frame.slice(6));
                        setMessages(prev => [...prev.slice(0, -1), { role: 'assistant', content: assistantContent }]);
                    }
                }
            } finally {
                await reader.cancel().catch(() => {});
            }
            if (!completed || !assistantContent) throw new Error('Incomplete stream');

            await api.post('/chat/save', { session_id: activeId, role: 'assistant', content: assistantContent })
                .catch(() => toast.error('The reply is visible here, but could not be saved to history.'));
        } catch {
            toast.error('Failed to get a response. Please try again.');
            setMessages(prev => prev.slice(0, -1));
        } finally {
            setIsStreaming(false);
        }
    };

    return (
        <div className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-4xl flex-col px-3 sm:min-h-[calc(100dvh-7rem)] sm:px-5 lg:min-h-[calc(100dvh-8rem)]">
            <header className="flex flex-wrap items-center justify-end gap-2 py-2">
                <Button variant="outline" size="sm" onClick={() => setMemoryRequest({})}><Brain /> Memory</Button>
                <SavedMemorySheet request={memoryRequest} onClose={() => setMemoryRequest(null)}
                    onSave={() => { if (memoryRequest?.fromComposer) setInput(''); }} />
                <Sheet open={historyOpen} onOpenChange={open => {
                    if (isDeleting) return;
                    if (open) { setHistoryError(''); setSessions(null); }
                    setManagingHistory(false);
                    setSelectedChats([]);
                    setPendingDelete(null);
                    setHistoryOpen(open);
                }}>
                    <SheetTrigger asChild>
                        <Button variant="outline" size="sm"><History /> History</Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="elevate-workspace feature-workspace w-[min(26rem,95vw)] gap-0 bg-card text-foreground">
                        <SheetHeader className="border-b pr-12">
                            <SheetTitle>Chat history</SheetTitle>
                            <SheetDescription>Open a saved conversation to continue it.</SheetDescription>
                        </SheetHeader>
                        {Boolean(sessions?.length) && <div className="flex flex-wrap justify-between gap-2 border-b px-4 py-2">
                            <Button size="sm" variant="ghost" disabled={isDeleting || isStreaming || isOpeningChat} onClick={() => {
                                setManagingHistory(value => !value);
                                setSelectedChats([]);
                                setPendingDelete(null);
                            }}>{managingHistory ? 'Done' : 'Select chats'}</Button>
                            {managingHistory && <Button size="sm" variant="outline" disabled={isDeleting || !selectedChats.length}
                                onClick={() => setPendingDelete('selected')}><Trash2 /> Delete selected ({selectedChats.length})</Button>}
                            {!managingHistory && <Button size="sm" variant="ghost" className="text-destructive" disabled={isDeleting || isStreaming || isOpeningChat}
                                onClick={() => setPendingDelete('all')}><Trash2 /> Delete all</Button>}
                        </div>}
                        {pendingDelete && <div className="space-y-2 border-b bg-background p-4">
                            <p className="text-sm font-semibold">{pendingDelete === 'all' ? 'Delete all chat history?' : `Delete ${selectedChats.length} selected chat${selectedChats.length === 1 ? '' : 's'}?`}</p>
                            <p className="text-xs text-muted-foreground">This permanently deletes the conversations. Saved Memory stays intact.</p>
                            <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="sm" disabled={isDeleting} onClick={() => setPendingDelete(null)}>Cancel</Button>
                                <Button variant="destructive" size="sm" disabled={isDeleting || isStreaming || isOpeningChat}
                                    onClick={() => void deleteChats()}>{isDeleting ? 'Deleting…' : 'Confirm deletion'}</Button>
                            </div>
                        </div>}
                        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" aria-busy={!sessions && !historyError}>
                            {historyError ? <div className="space-y-2">
                                <p role="alert" className="text-sm text-muted-foreground">{historyError}</p>
                                <Button variant="outline" size="sm" onClick={() => { setHistoryError(''); setHistoryAttempt(attempt => attempt + 1); }}>Retry</Button>
                            </div> : !sessions ? <p role="status" className="text-sm text-muted-foreground">Loading chats…</p>
                                : sessions.length === 0 ? <p className="text-sm text-muted-foreground">No saved chats yet.</p>
                                : sessions.map(session => managingHistory ? (
                                    <label key={session.id} className="flex cursor-pointer items-center gap-3 rounded-xl border bg-background p-3 text-sm">
                                        <input type="checkbox" checked={selectedChats.includes(session.id)} disabled={isDeleting || pendingDelete !== null}
                                            onChange={event => {
                                                const checked = event.target.checked;
                                                setSelectedChats(ids => checked ? [...ids, session.id] : ids.filter(id => id !== session.id));
                                            }} />
                                        <span className="min-w-0 truncate">{session.title}</span>
                                    </label>
                                ) : (
                                    <button key={session.id} type="button" disabled={isStreaming || isOpeningChat || isDeleting || pendingDelete !== null}
                                        aria-current={session.id === sessionId ? 'true' : undefined}
                                        onClick={() => void openChat(session.id)}
                                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:border-primary/45 disabled:opacity-60 ${session.id === sessionId ? 'bg-accent' : 'bg-background'}`}>
                                        <MessageSquare className="mt-0.5 size-4 shrink-0 text-primary" />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium">{session.title}</span>
                                            <span className="mt-1 block text-xs text-muted-foreground">{new Date(session.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
                                        </span>
                                    </button>
                                ))}
                        </div>
                    </SheetContent>
                </Sheet>
                <Button variant="ghost" size="sm" disabled={isStreaming || isOpeningChat || isDeleting} onClick={newChat}>
                    <Plus /> New chat
                </Button>
            </header>

            <div className="flex flex-1 flex-col py-4">
                {isOpeningChat && !hasConversation ? (
                    <p role="status" className="my-auto py-8 text-center text-sm text-muted-foreground">Opening conversation…</p>
                ) : !hasConversation ? (
                    <div className="mx-auto my-auto w-full max-w-2xl space-y-7 py-5 sm:py-10">
                        <div className="text-center">
                            <span className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl bg-accent text-primary"><Sparkles className="size-5" /></span>
                            <h1 className="text-3xl font-semibold leading-tight sm:text-5xl">What would you like to work on?</h1>
                            <p className="mt-3 text-sm text-muted-foreground sm:text-base">Ask about your resume, interviews, or what to learn next.</p>
                        </div>
                        <div className="grid gap-x-6 sm:grid-cols-2">
                            {suggestions.map(({ title, prompt, icon: Icon }) => (
                                <button key={title} type="button" onClick={() => { setInput(prompt); composerRef.current?.focus(); }}
                                    className="group flex w-full items-center gap-3 border-b px-2 py-3.5 text-left text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                                    <Icon className="size-4 shrink-0 text-primary" /><span className="flex-1">{title}</span>
                                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                                </button>
                            ))}
                        </div>
                    </div>
                ) : <div className="mx-auto w-full max-w-3xl space-y-7">
                    <h1 className="sr-only">Career assistant conversation</h1>
                    {messages.map((message, index) => {
                        const fromUser = message.role === 'user';
                        if (!fromUser && !message.content && !isStreaming) return null;
                        return <motion.article key={index}
                            initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}
                            className={`flex min-w-0 gap-2.5 sm:gap-3 ${fromUser ? 'flex-row-reverse' : ''}`}
                            aria-label={fromUser ? 'Your message' : 'Assistant reply'}>
                            {!fromUser && <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Bot className="size-4" /></span>}
                            <div className={`min-w-0 text-sm ${fromUser ? 'max-w-[90%] rounded-2xl bg-accent px-4 py-3 text-accent-foreground sm:max-w-[75%]' : 'flex-1 pt-1'}`}>
                                {fromUser ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : message.content ? <>
                                    <div className="prose prose-sm dark:prose-invert max-w-none break-words prose-p:leading-relaxed prose-pre:bg-muted prose-pre:text-foreground [&_pre_code]:text-foreground">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                                    </div>
                                    {(!isStreaming || index !== messages.length - 1) && <Button size="sm" variant="ghost" className="-ml-2 mt-1 text-muted-foreground" onClick={async () => {
                                        try {
                                            await navigator.clipboard.writeText(message.content);
                                            toast.success('Response copied.');
                                        } catch {
                                            toast.error('Could not copy the response.');
                                        }
                                    }}><Copy /> Copy</Button>}
                                </> : <p role="status" className="text-muted-foreground">Preparing a response…</p>}
                            </div>
                        </motion.article>;
                    })}
                    <div ref={conversationEnd} className="scroll-mb-24" />
                </div>}
            </div>

            <form className="sticky bottom-0 z-10 mt-auto bg-gradient-to-b from-transparent via-background to-background pb-3 pt-4 sm:pb-5" onSubmit={event => { event.preventDefault(); void sendMessage(input); }}>
                <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border bg-card p-2 shadow-lg shadow-black/5 focus-within:border-primary/60">
                    <textarea ref={composerRef} rows={1} maxLength={8000} value={input} onChange={event => setInput(event.target.value)}
                        aria-label="Message the career assistant" placeholder="Ask about your career…"
                        onKeyDown={event => {
                            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                event.preventDefault();
                                void sendMessage(input);
                            }
                        }}
                        className="min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted-foreground" />
                    <Button type="submit" size="icon" disabled={!input.trim() || isStreaming || isOpeningChat || isDeleting} aria-label="Send message"><ArrowUp /></Button>
                </div>
            </form>
        </div>
    );
}

import { Request, Response } from "express";
import { Readable } from "node:stream";
import { prisma } from "../utils/prisma";
import { aiStreamChat } from "../services/fastapi.service";
import { retrieveSavedMemory } from "../utils/retrieveSavedMemory";

async function loadSavedMemories(userId: string): Promise<{ content: string }[]> {
    try {
        return await prisma.savedMemory.findMany({
            where: { userId },
            orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
            select: { content: true },
        });
    } catch (error) {
        console.warn("[Chat] Saved Memory unavailable; continuing without it", error instanceof Error ? error.name : "");
        return [];
    }
}

export async function streamChat(req: Request, res: Response) {
    const userId = (req as Request & { userId: string }).userId;
    const { messages } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20 ||
        messages.some(message => !message || !["user", "assistant"].includes(message.role)
            || typeof message.content !== "string" || message.content.length > 8000)) {
        res.status(400).json({ message: "Invalid chat messages." });
        return;
    }
    const controller = new AbortController();
    res.once("close", () => controller.abort());
    try {
        const [user, resume, interviews, roadmap, memories] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: { fullName: true, userInfo: { select: { careerGoal: true, skills: { select: { name: true } } } } },
            }),
            prisma.resumeAnalysis.findFirst({ where: { userId }, orderBy: { createdAt: "desc" },
                select: { summary: true, skills: true, scoreFeedback: true } }),
            prisma.interviewSession.findMany({ where: { userId, status: "completed" }, orderBy: { completedAt: "desc" },
                take: 4, select: { role: true, totalScore: true, summaryStrengths: true, summaryWeaknesses: true } }),
            prisma.roadmap.findFirst({ where: { userId }, orderBy: { createdAt: "desc" },
                select: { targetRole: true, phaseProgress: true } }),
            loadSavedMemories(userId),
        ]);
        const context = [
            ...(resume ? ["Latest resume: " + JSON.stringify(resume)] : []),
            ...interviews.map(interview => "Interview: " + JSON.stringify(interview)),
            ...(roadmap ? ["Learning roadmap: " + JSON.stringify(roadmap)] : []),
        ].map(entry => entry.slice(0, 1600));
        const query = [...messages].reverse().find(message => message.role === "user")?.content ?? "";
        const savedMemory = retrieveSavedMemory(query, memories);
        const upstream = await aiStreamChat(userId, { messages, context, savedMemory, userContext: {
            fullName: user?.fullName ?? "candidate",
            careerGoal: user?.userInfo?.careerGoal ?? "",
            skills: user?.userInfo?.skills.map(skill => skill.name) ?? [],
        } }, controller.signal);
        if (!upstream.ok || !upstream.body) {
            console.warn("[Chat] AI service returned an unsuccessful response", upstream.status);
            res.status(502).json({ message: "The assistant is temporarily unavailable." });
            return;
        }
        res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
        const stream = Readable.from(upstream.body as unknown as AsyncIterable<Uint8Array>);
        stream.on("error", () => res.end());
        stream.pipe(res);
    } catch (error) {
        if (!controller.signal.aborted) {
            console.error("[Chat] Could not start assistant stream", error instanceof Error ? error.name : "");
            res.status(502).json({ message: "The assistant is temporarily unavailable." });
        }
    }
}

export async function deleteChatSessions(req: Request, res: Response) {
    const userId = (req as Request & { userId: string }).userId;
    const { all, sessionIds } = req.body ?? {};
    const validSelection = Array.isArray(sessionIds) && sessionIds.length > 0 && sessionIds.length <= 1000 &&
        sessionIds.every(id => typeof id === "string" && id.length > 0 && id.length <= 128);
    if (!(all === true && sessionIds === undefined) && !(all === undefined && validSelection)) {
        res.status(400).json({ message: "Choose chat sessions to delete or select Delete all." });
        return;
    }
    const { count } = await prisma.chatMessage.deleteMany({
        where: all === true ? { userId } : { userId, sessionId: { in: sessionIds } },
    });
    res.json({ deletedMessages: count });
}

export async function listChatSessions(req: Request, res: Response) {
    const userId = (req as Request & { userId: string }).userId;
    try {
        const sessions = await prisma.$queryRaw<{ id: string; title: string; updatedAt: Date }[]>`
            SELECT latest."sessionId" AS id,
                   COALESCE(NULLIF(LEFT(REGEXP_REPLACE(TRIM(first_message.content), '[[:space:]]+', ' ', 'g'), 80), ''), 'Untitled chat') AS title,
                   latest."updatedAt"
            FROM (
                SELECT "sessionId", MAX("createdAt") AS "updatedAt"
                FROM chat_messages
                WHERE "userId" = ${userId}
                GROUP BY "sessionId"
            ) latest
            LEFT JOIN LATERAL (
                SELECT content FROM chat_messages
                WHERE "userId" = ${userId} AND "sessionId" = latest."sessionId" AND role = 'user'
                ORDER BY "createdAt", id
                LIMIT 1
            ) first_message ON TRUE
            ORDER BY latest."updatedAt" DESC, latest."sessionId"
        `;
        res.json({ sessions });
    } catch (error) {
        console.error("[Chat] session list error:", error);
        res.status(500).json({ message: "Failed to fetch saved chats." });
    }
}

/** Returns the saved transcript in order for the authenticated user. */
export async function getChatHistory(req: Request, res: Response) {
    try {
        const userId = (req as any).userId;
        const sessionId = req.query.session_id;

        if (typeof sessionId !== "string" || !sessionId || sessionId.length > 128) {
            return res.status(400).json({ message: "session_id is required" });
        }

        const rows = await prisma.chatMessage.findMany({
            where: { userId, sessionId },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { role: true, content: true },
        });

        return res.json({ messages: rows });
    } catch (error) {
        console.error("[Chat] history error:", error);
        return res.status(500).json({ message: "Failed to fetch chat history." });
    }
}

/**
 * POST /chat/save
 * Body: { session_id: string; role: 'user' | 'assistant'; content: string }
 * Inserts one chat message row for the current user.
 */
export async function saveChatMessage(req: Request, res: Response) {
    try {
        const userId = (req as any).userId;
        const { session_id, role, content } = req.body;

        if (typeof session_id !== "string" || !session_id || session_id.length > 128 ||
            typeof content !== "string" || !content.trim()) {
            return res.status(400).json({ message: "session_id, role, and content are required" });
        }

        if (!["user", "assistant"].includes(role)) {
            return res.status(400).json({ message: "role must be 'user' or 'assistant'" });
        }

        await prisma.chatMessage.create({
            data: {
                userId,
                sessionId: session_id,
                role,
                content,
            },
        });

        return res.json({ ok: true });
    } catch (error) {
        console.error("[Chat] save error:", error);
        return res.status(500).json({ message: "Failed to save chat message." });
    }
}

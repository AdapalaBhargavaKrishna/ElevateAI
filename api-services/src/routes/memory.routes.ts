import { Router, type Request, type Response } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../utils/prisma";

const router = Router();
const limits = { entries: 20, characters: 3000 };
const select = { id: true, content: true, updatedAt: true } as const;

function owner(req: Request) {
    return (req as Request & { userId: string }).userId;
}

async function memoryState(db: Prisma.TransactionClient, userId: string) {
    const memories = await db.savedMemory.findMany({
        where: { userId }, select, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { memories, limits, usedCharacters: memories.reduce((total, entry) => total + entry.content.length, 0) };
}

router.get("/", async (req, res) => {
    res.json(await memoryState(prisma, owner(req)));
});

function writeMemory(update: boolean) {
    return async (req: Request, res: Response) => {
        const userId = owner(req);
        const id = typeof req.params.id === "string" ? req.params.id : undefined;
        const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
        if (!content || content.length > limits.characters || (update && !id)) {
            res.status(400).json({ message: "Enter a memory between 1 and 3,000 characters." });
            return;
        }
        const result = await prisma.$transaction(async db => {
            // Serialize quota checks for concurrent saves by the same user.
            const users = await db.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
            if (!users.length) return { status: 404, message: "Account not found." };
            const state = await memoryState(db, userId);
            const existing = id ? state.memories.find(entry => entry.id === id) : undefined;
            if (update && !existing) return { status: 404, message: "Memory not found." };
            if ((!update && state.memories.length >= limits.entries) ||
                state.usedCharacters - (existing?.content.length ?? 0) + content.length > limits.characters) {
                return { status: 409, message: "Saved Memory is full. Shorten or remove an entry to make room." };
            }
            if (existing) {
                await db.savedMemory.update({ where: { id: existing.id, userId }, data: { content } });
            } else {
                await db.savedMemory.create({ data: { userId, content } });
            }
            return { status: update ? 200 : 201, state: await memoryState(db, userId) };
        });
        res.status(result.status).json(result.state ?? { message: result.message });
    };
}

router.post("/", writeMemory(false));
router.patch("/:id", writeMemory(true));
router.delete("/:id", async (req, res) => {
    const userId = owner(req);
    const id = typeof req.params.id === "string" ? req.params.id : undefined;
    if (!id) {
        res.status(404).json({ message: "Memory not found." });
        return;
    }
    const result = await prisma.$transaction(async db => {
        await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        const deletion = await db.savedMemory.deleteMany({ where: { id, userId } });
        return deletion.count ? memoryState(db, userId) : null;
    });
    if (!result) {
        res.status(404).json({ message: "Memory not found." });
        return;
    }
    res.json(result);
});

export default router;

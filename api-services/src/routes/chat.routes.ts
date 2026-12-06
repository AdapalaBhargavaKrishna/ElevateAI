// routes/chat.routes.ts
import { Router } from "express";
import { deleteChatSessions, getChatHistory, listChatSessions, saveChatMessage, streamChat } from "../controllers/chat.controllers";
import { requireAuth } from "../middleware/auth.middleware";
import memoryRoutes from "./memory.routes";

const router = Router();

// All chat routes require authentication
router.use(requireAuth);

// GET /chat/history?session_id=XXX
router.get("/history", getChatHistory);
router.get("/sessions", listChatSessions);
router.delete("/sessions", deleteChatSessions);
router.use("/memory", memoryRoutes);

// POST /chat/save
router.post("/save", saveChatMessage);
router.post("/stream", streamChat);

export default router;

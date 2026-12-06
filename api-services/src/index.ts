import dotenv from "dotenv";
dotenv.config()
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import passport from "./utils/passport";

import authRoutes from "./routes/auth.routes";
import interviewRoutes from "./routes/interview.routes";
import userInfoRoutes from "./routes/userInfo.routes";
import resumeRoutes from "./routes/resume.routes";
import roadmapRoutes from "./routes/roadmap.routes";
import chatRoutes from "./routes/chat.routes";
import jobsRoutes from "./routes/jobs.routes";
import { requireAuth } from "./middleware/auth.middleware";
import { prisma } from "./utils/prisma";

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors({
    origin: (origin, callback) => {
        const allowed = (process.env.FRONTEND_URL || "http://localhost:3000")
            .split(",")
            .map(o => o.trim())
            .filter(Boolean);
        if (!origin || allowed.includes(origin)) {
            callback(null, true);
        } else {
            console.error(`[CORS] Blocked origin: ${origin}`);
            callback(new Error(`CORS: origin ${origin} not allowed`));
        }
    },
    credentials: true,
}));

app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());

app.use("/auth", authRoutes);
app.use("/interview", interviewRoutes);
app.use("/user-info", userInfoRoutes);
app.use("/resume", resumeRoutes);
app.use("/roadmap", roadmapRoutes);
app.use("/chat", chatRoutes);
app.use("/jobs", jobsRoutes);

app.get("/readiness/history", requireAuth, async (req, res) => {
    const userId = (req as typeof req & { userId: string }).userId;
    const select = { id: true, score: true, createdAt: true } as const;
    const [first, recent] = await Promise.all([
        prisma.readinessSnapshot.findFirst({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select }),
        prisma.readinessSnapshot.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100, select }),
    ]);
    const latest = recent[0];
    res.json({ snapshots: recent.reverse(), progress: first && latest ? latest.score - first.score : null });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok' })
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

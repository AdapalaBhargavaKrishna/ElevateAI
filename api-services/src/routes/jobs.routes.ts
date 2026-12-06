import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware";
import { aiSearchJobs } from "../services/fastapi.service";
import { getRoleFits } from "../services/job-role-fit";
import { prisma } from "../utils/prisma";

const router = Router();

async function getJobProfile(userId: string) {
    const [profile, resume] = await Promise.all([
        prisma.userInfo.findUnique({ where: { userId }, include: { skills: true } }),
        prisma.resumeAnalysis.findFirst({
            where: { userId },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: { skills: true, summary: true, experience: true, projects: true },
        }),
    ]);
    const resumeSkills: unknown = JSON.parse(resume?.skills || "[]");
    const skills = [...(profile?.skills.map(({ name }) => name) ?? []),
        ...(Array.isArray(resumeSkills) ? resumeSkills.filter((value): value is string => typeof value === "string") : [])];
    return { profile, resume, skills };
}

router.get("/role-fits", requireAuth, async (req, res) => {
    const userId = (req as typeof req & { userId: string }).userId;
    try {
        const { skills } = await getJobProfile(userId);
        res.json({ roles: getRoleFits(skills) });
    } catch {
        res.status(500).json({ message: "Role suggestions are temporarily unavailable." });
    }
});

router.get("/remote", async (_req, res) => {
    try {
        res.json(await aiSearchJobs("public", { mode: "remote" }));
    } catch {
        res.status(502).json({ message: "Remote jobs are temporarily unavailable." });
    }
});

router.post("/search", requireAuth, async (req, res) => {
    const userId = (req as typeof req & { userId: string }).userId;
    const { country = "", mode = "any", experience = "any", skillCoverage = true } = req.body ?? {};
    if (typeof country !== "string" || !["", "in", "us", "gb", "ca", "au", "de", "fr", "nl", "sg"].includes(country)
        || !["any", "remote", "hybrid", "onsite"].includes(mode)
        || !["any", "entry", "mid", "senior"].includes(experience)
        || typeof skillCoverage !== "boolean") {
        res.status(400).json({ message: "Invalid job search filters." });
        return;
    }
    try {
        const [{ profile, resume, skills }, recentInterview] = await Promise.all([
            getJobProfile(userId),
            prisma.interviewSession.findFirst({
                where: { userId, status: "completed" },
                orderBy: { completedAt: "desc" },
                select: { role: true, level: true, summaryStrengths: true },
            }),
        ]);
        const query = [profile?.careerGoal, profile?.currentRole, skills.join(" "),
            recentInterview?.role, recentInterview?.level, recentInterview?.summaryStrengths?.slice(0, 600), resume?.summary,
            resume?.experience, resume?.projects].filter(Boolean).join(" ").slice(0, 6000);
        res.json(await aiSearchJobs(userId, { country, mode, experience, profile: query,
            skills: skills.slice(0, 150), skill_coverage: skillCoverage }));
    } catch {
        res.status(502).json({ message: "Job search is temporarily unavailable." });
    }
});

export default router;

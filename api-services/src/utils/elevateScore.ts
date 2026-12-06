import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

type RoadmapPhaseProgress = { phaseNumber?: number; completed?: boolean };
type RoadmapDataShape = { phases?: unknown[] };

function clamp100(value: number): number {
  return Math.min(Math.max(value, 0), 100);
}

async function measureReadiness(userId: string, db: Prisma.TransactionClient) {
  const sessions = await db.interviewSession.findMany({
    where: { userId, status: "completed", totalScore: { not: null } },
    orderBy: { completedAt: "desc" },
    take: 10,
    select: { totalScore: true },
  });

  const interviewAvg =
    sessions.length > 0
      ? sessions.reduce((sum, item) => sum + (item.totalScore ?? 0), 0) / sessions.length
      : null;

  const latestResume = await db.resumeAnalysis.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { overallScore: true },
  });
  const resumeScore = latestResume?.overallScore ?? null;

  const roadmaps = await db.roadmap.findMany({
    where: { userId },
    select: { phaseProgress: true, roadmapData: true },
  });

  let totalPhases = 0;
  let completedPhases = 0;
  for (const roadmap of roadmaps) {
    try {
      const progress = JSON.parse(roadmap.phaseProgress || "[]") as RoadmapPhaseProgress[];
      const data = JSON.parse(roadmap.roadmapData || "{}") as RoadmapDataShape;
      const phaseCount = Array.isArray(data.phases) ? data.phases.length : progress.length;
      totalPhases += phaseCount;
      completedPhases += progress.filter((entry) => Boolean(entry.completed)).length;
    } catch {
      // ignore malformed roadmap data
    }
  }
  const roadmapPct = totalPhases > 0 ? (completedPhases / totalPhases) * 100 : null;

  const attempts = await db.assessmentAttempt.findMany({
    where: { userId },
    select: { passed: true },
  });
  const assessmentPct =
    attempts.length > 0 ? (attempts.filter((attempt) => attempt.passed).length / attempts.length) * 100 : null;

  const userInfo = await db.userInfo.findUnique({
    where: { userId },
    include: {
      skills: true,
      experiences: true,
      education: true,
      projects: true,
      certifications: true,
    },
  });

  let profilePct: number | null = null;
  if (userInfo) {
    const checks = [
      Boolean(userInfo.phone),
      Boolean(userInfo.location),
      Boolean(userInfo.bio),
      Boolean(userInfo.careerGoal),
      Boolean(userInfo.currentRole),
      Boolean(userInfo.yearsOfExp),
      Boolean(userInfo.website || userInfo.github || userInfo.linkedin),
      userInfo.skills.length > 0,
      userInfo.experiences.length > 0,
      userInfo.education.length > 0,
    ];
    profilePct = (checks.filter(Boolean).length / checks.length) * 100;
  }

  const signals = { interview: interviewAvg, resume: resumeScore, roadmap: roadmapPct, assessment: assessmentPct, profile: profilePct };
  const weights = { interview: 0.35, resume: 0.3, roadmap: 0.15, assessment: 0.1, profile: 0.1 };
  let total = 0;
  let presentWeight = 0;
  for (const key of Object.keys(weights) as (keyof typeof weights)[]) {
    const score = signals[key];
    if (score === null) continue;
    total += weights[key] * clamp100(score);
    presentWeight += weights[key];
  }
  return { score: presentWeight ? Math.round(total / presentWeight) : 0, signals };
}

export async function computeElevateScore(userId: string): Promise<number> {
  return (await measureReadiness(userId, prisma)).score;
}

export async function refreshElevateScore(userId: string, event?: string): Promise<number> {
  return prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const { score, signals } = await measureReadiness(userId, db);
    await db.user.update({ where: { id: userId }, data: { elevateScore: score } });
    if (event) {
      await db.readinessSnapshot.upsert({
        where: { userId_event: { userId, event } },
        create: { userId, event, score, signals },
        update: {},
      });
    }
    return score;
  });
}

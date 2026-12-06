import { Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { aiAnalyzeResumeFile, aiAnalyzeResumeText, ResumeAIResult } from "../services/fastapi.service";
import multer from "multer";
import { refreshElevateScore } from "../utils/elevateScore";

function historicalAtsScore(score: number | null, grade: string | null, breakdown: string | null) {
    // Older no-JD analyses could store zero without any scored ATS criteria.
    const hasBreakdown = Boolean(breakdown?.trim() && !/^\{\s*\}$/.test(breakdown.trim()));
    return score === 0 && !grade && !hasBreakdown ? null : score;
}

// Multer — memory storage (no disk writes needed)
export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const allowed = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF and DOCX files are allowed"));
        }
    },
});

// ─── Helper: save AI result to Supabase via Prisma ───────────────────────────

async function saveResumeAnalysis(userId: string, result: ResumeAIResult, fileName?: string) {
    const { parsed_resume: p, skills_analysis, score, ats } = result;

    return prisma.resumeAnalysis.create({
        data: {
            userId,
            fileName:          fileName            ?? null,
            name:              p.name              ?? null,
            email:             p.email             ?? null,
            phone:             p.phone             ?? null,
            location:          p.location          ?? null,
            summary:           p.summary           ?? null,
            skills:            JSON.stringify(p.skills            ?? []),
            experience:        JSON.stringify(p.experience        ?? []),
            projects:          JSON.stringify(p.projects          ?? []),
            education:         JSON.stringify(p.education         ?? []),
            certifications:    JSON.stringify(p.certifications    ?? []),
            languages:         JSON.stringify(p.languages         ?? []),
            achievements:      JSON.stringify(p.achievements      ?? []),
            codingProfiles:    JSON.stringify(p.coding_profiles   ?? []),
            skillsAnalysis:    JSON.stringify(skills_analysis     ?? {}),
            overallScore:      score?.overall_score ?? null,
            scoreGrade:        score?.grade         ?? null,
            scoreBreakdown:    JSON.stringify(score?.breakdown     ?? {}),
            scoreDeductions:   JSON.stringify(score?.deductions    ?? []),
            scoreStrengths:    JSON.stringify(score?.strengths     ?? []),
            scoreWeaknesses:   JSON.stringify(score?.weaknesses    ?? []),
            scoreFeedback:     score?.verdict        ?? null,
            atsScore:          ats?.ats_score         ?? null,
            atsGrade:          ats?.ats_grade         ?? null,
            willPassAts:       ats?.will_pass_ats     ?? null,
            atsBreakdown:      JSON.stringify(ats?.breakdown       ?? {}),
            atsRecommendations: JSON.stringify(ats?.recommendations ?? []),
        },
    });
}

// ─── POST /resume/analyze-file ────────────────────────────────────────────────

export async function analyzeResumeFile(req: Request, res: Response) {
    try {
        const userId = (req as any).userId as string;
        const file   = req.file;
        const targetRole = typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
        const jobDescription = typeof req.body?.jobDescription === "string" ? req.body.jobDescription.trim() : "";

        if (!file) {
            return res.status(400).json({ message: "No file uploaded." });
        }

        // 1. Call Python AI service (same server, port 8000)
        const aiResult = await aiAnalyzeResumeFile(
            userId,
            file.buffer,
            file.originalname,
            file.mimetype,
            targetRole || undefined,
            jobDescription || undefined
        );

        // 2. Save to Supabase via Prisma
        const saved = await saveResumeAnalysis(userId, aiResult, file.originalname);
        await refreshElevateScore(userId, "resume:" + saved.id);

        // 3. Return to frontend
        return res.status(200).json({
            analysisId:      saved.id,
            parsed_resume:   aiResult.parsed_resume,
            skills_analysis: aiResult.skills_analysis,
            score:           aiResult.score,
            ats:             aiResult.ats,
        });
    } catch (err) {
        console.error("analyzeResumeFile error:", err);
        return res.status(500).json({ message: "Something went wrong." });
    }
}

// ─── POST /resume/analyze-text ────────────────────────────────────────────────

export async function analyzeResumeText(req: Request, res: Response) {
    try {
        const userId     = (req as any).userId as string;
        const { resumeText, targetRole, jobDescription } = req.body;

        if (!resumeText) {
            return res.status(400).json({ message: "resumeText is required." });
        }

        const aiResult = await aiAnalyzeResumeText(
            userId,
            resumeText,
            typeof targetRole === "string" ? targetRole.trim() || undefined : undefined,
            typeof jobDescription === "string" ? jobDescription.trim() || undefined : undefined
        );
        const saved    = await saveResumeAnalysis(userId, aiResult);
        await refreshElevateScore(userId, "resume:" + saved.id);

        return res.status(200).json({
            analysisId:      saved.id,
            parsed_resume:   aiResult.parsed_resume,
            skills_analysis: aiResult.skills_analysis,
            score:           aiResult.score,
            ats:             aiResult.ats,
        });
    } catch (err) {
        console.error("analyzeResumeText error:", err);
        return res.status(500).json({ message: "Something went wrong." });
    }
}

// ─── GET /resume/history ──────────────────────────────────────────────────────

export async function getResumeHistory(req: Request, res: Response) {
    try {
        const userId = (req as any).userId as string;

        const analyses = await prisma.resumeAnalysis.findMany({
            where:   { userId },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: {
                id:           true,
                fileName:     true,
                name:         true,
                overallScore: true,
                scoreGrade:   true,
                atsScore:     true,
                atsGrade:     true,
                atsBreakdown: true,
                scoreFeedback: true,
                skills: true,
                scoreBreakdown: true,
                createdAt:    true,
            },
        });

        return res.status(200).json({
            analyses: analyses.map(({ skills, scoreBreakdown, atsBreakdown, ...analysis }) => ({
                ...analysis,
                atsScore: historicalAtsScore(analysis.atsScore, analysis.atsGrade, atsBreakdown),
                skills: JSON.parse(skills || "[]"),
                scoreBreakdown: JSON.parse(scoreBreakdown || "{}"),
            })),
        });
    } catch (err) {
        console.error("getResumeHistory error:", err);
        return res.status(500).json({ message: "Something went wrong." });
    }
}

// ─── GET /resume/:analysisId ──────────────────────────────────────────────────

export async function getResumeDetail(req: Request, res: Response) {
    try {
        const userId       = (req as any).userId as string;
        const analysisIdParam = req.params.analysisId;
        const analysisId = Array.isArray(analysisIdParam) ? analysisIdParam[0] : analysisIdParam;

        if (!analysisId) {
            return res.status(400).json({ message: "analysisId is required." });
        }

        const a = await prisma.resumeAnalysis.findFirst({
            where: { id: analysisId, userId },
        });

        if (!a) return res.status(404).json({ message: "Analysis not found." });

        return res.status(200).json({
            id:             a.id,
            fileName:       a.fileName,
            name:           a.name,
            email:          a.email,
            phone:          a.phone,
            location:       a.location,
            summary:        a.summary,
            createdAt:      a.createdAt,
            skills:         JSON.parse(a.skills        ?? "[]"),
            experience:     JSON.parse(a.experience    ?? "[]"),
            projects:       JSON.parse(a.projects      ?? "[]"),
            education:      JSON.parse(a.education     ?? "[]"),
            certifications: JSON.parse(a.certifications ?? "[]"),
            languages:      JSON.parse(a.languages     ?? "[]"),
            achievements:   JSON.parse(a.achievements  ?? "[]"),
            codingProfiles: JSON.parse(a.codingProfiles ?? "[]"),
            skillsAnalysis: JSON.parse(a.skillsAnalysis ?? "{}"),
            score: {
                overall_score: a.overallScore,
                grade:         a.scoreGrade,
                breakdown:     JSON.parse(a.scoreBreakdown  ?? "{}"),
                deductions:    JSON.parse(a.scoreDeductions ?? "[]"),
                strengths:     JSON.parse(a.scoreStrengths  ?? "[]"),
                weaknesses:    JSON.parse(a.scoreWeaknesses ?? "[]"),
                verdict:       a.scoreFeedback,
            },
            ats: {
                ats_score:       historicalAtsScore(a.atsScore, a.atsGrade, a.atsBreakdown),
                ats_grade:       a.atsGrade,
                will_pass_ats:   a.willPassAts,
                breakdown:       JSON.parse(a.atsBreakdown        ?? "{}"),
                recommendations: JSON.parse(a.atsRecommendations  ?? "[]"),
            },
        });
    } catch (err) {
        console.error("getResumeDetail error:", err);
        return res.status(500).json({ message: "Something went wrong." });
    }
}

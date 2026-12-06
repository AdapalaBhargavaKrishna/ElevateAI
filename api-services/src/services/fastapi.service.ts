// services/fastapi.service.ts
// Thin wrapper around the Python AI service (FastAPI)

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";
const INTERNAL_KEY = process.env.INTERNAL_API_KEY || process.env.INTERNAL_KEY || "";

export function aiStreamChat(userId: string, body: Record<string, unknown>, signal: AbortSignal) {
    return fetch(`${AI_SERVICE_URL}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-User-Id": userId, "X-Internal-Key": INTERNAL_KEY ?? "" },
        body: JSON.stringify(body),
        signal,
    });
}

interface FastAPIRequestOptions {
    userId: string;
    path: string;
    body: Record<string, unknown>;
}

const DEFAULT_AI_TIMEOUT_MS = 60000;
const DSA_AI_TIMEOUT_MS = 120000;

export function aiSearchJobs(userId: string, body: Record<string, unknown>) {
    return postToAI<unknown>({ userId, path: "/jobs/search", body }, 15000);
}
const START_INTERVIEW_TIMEOUT_MS = 90000;
const ROADMAP_AI_TIMEOUT_MS = 180000;
const AI_RETRY_DELAYS_MS = [1200, 2400];

export class AIServiceHttpError extends Error {
    status: number;
    detail: string;

    constructor(status: number, detail: string) {
        super(`AI service error [${status}]: ${detail}`);
        this.name = "AIServiceHttpError";
        this.status = status;
        this.detail = detail;
    }
}

async function postToAI<T>(
    { userId, path, body }: FastAPIRequestOptions,
    timeoutMs = DEFAULT_AI_TIMEOUT_MS
): Promise<T> {
    const attemptRequest = async (): Promise<T> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(`${AI_SERVICE_URL}${path}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-User-Id": userId,
                    "X-Internal-Key": INTERNAL_KEY,
                },
                body: JSON.stringify(body),
                signal: controller.signal,
            });

            if (!res.ok) {
                const error = await res.text();
                throw new AIServiceHttpError(res.status, error);
            }

            return res.json() as Promise<T>;
        } catch (err: any) {
            if (err?.name === "AbortError") {
                throw new AIServiceHttpError(504, "AI service timed out");
            }
            throw err;
        } finally {
            clearTimeout(timer);
        }
    };

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= AI_RETRY_DELAYS_MS.length; attempt += 1) {
        try {
            return await attemptRequest();
        } catch (err) {
            lastError = err;
            const shouldRetry =
                attempt < AI_RETRY_DELAYS_MS.length &&
                (
                    (err instanceof AIServiceHttpError && [503, 504].includes(err.status)) ||
                    (err instanceof TypeError)
                );

            if (!shouldRetry) {
                throw err;
            }

            await new Promise((resolve) => setTimeout(resolve, AI_RETRY_DELAYS_MS[attempt]));
        }
    }

    throw lastError instanceof Error
        ? lastError
        : new Error("AI request failed after retries.");
}

// ─── Interview Types ──────────────────────────────────────────────────────────

export interface StartInterviewRequest {
    role: string;
    level: string;
    interview_type: string;
    difficulty: string;
    question_count: number;
    timer_enabled: boolean;
    time_per_question: number | null;
    mode: string;
    candidate_context?: string;
    resume_text?: string;
    job_description?: string;
}

export interface QuestionOut {
    question_text: string;
    category: string;
    hint_level_1: string;
    hint_level_2: string;
}

export interface StartInterviewResponse {
    session_id: string;
    first_question: QuestionOut;
    total_questions: number;
    questions: QuestionOut[];
}

export interface AnswerSubmitRequest {
    question: string;
    answer: string;
    role: string;
    level: string;
    interview_type: string;
    mode: string;
}

export interface EvaluationResult {
    technical_score: number;
    depth_score: number;
    clarity_score: number;
    relevance_score: number;
    structure_score: number;
    overall_score: number;
    explanation: string;
    teaching_note: string;
    strengths: string;
    weaknesses: string;
    improvement_suggestions: string;
}

export interface AnswerSubmitResponse {
    evaluation: EvaluationResult;
    next_question: QuestionOut | null;
    follow_up_question?: QuestionOut | null;
    is_last_question: boolean;
    questions_answered: number;
    total_questions: number;
}

export interface SummaryRequest {
    questions: string[];
    answers: string[];
}

export interface SessionSummaryResponse {
    overall_summary: string;
    strengths: string;
    weaknesses: string;
    final_score: number;
    verdict: string;
}

export interface DSAQuestionOut {
    problem_title: string;
    problem_description: string;
    examples: Array<{ input: string; output: string; explanation: string }>;
    constraints: string[];
    boilerplate_js: string;
    boilerplate_python: string;
    test_cases: Array<{ input: unknown[]; expected_output: unknown }>;
    hint_level_1: string;
    hint_level_2: string;
    category: string;
    difficulty: string;
}

export interface DSAStartRequest {
    role: string;
    level: string;
    difficulty: string;
    question_count: number;
    resume_text?: string;
    job_description?: string;
}

export interface DSAStartResponse {
    questions: DSAQuestionOut[];
}

export interface DSAEvaluateRequest {
    problem_description: string;
    user_code: string;
    language: string;
    test_results: unknown;
    role: string;
    level: string;
}

export interface DSAEvaluateResponse {
    correctness_score: number;
    time_complexity: string;
    space_complexity: string;
    code_quality_score: number;
    overall_score: number;
    strengths: string[];
    weaknesses: string[];
    improvement_suggestions: string[];
    optimal_approach_hint: string;
}

export interface DSASummaryRequest {
    questions: string[];
    codes: string[];
    evaluations: unknown[];
}

// ─── Interview service functions ──────────────────────────────────────────────

export async function aiStartInterview(
    userId: string,
    payload: StartInterviewRequest,
    timeoutMs = START_INTERVIEW_TIMEOUT_MS
): Promise<StartInterviewResponse> {
    return postToAI<StartInterviewResponse>({
        userId,
        path: "/interview/start",
        body: payload as unknown as Record<string, unknown>,
    }, timeoutMs);
}

export async function aiSubmitAnswer(
    userId: string,
    payload: AnswerSubmitRequest
): Promise<AnswerSubmitResponse> {
    return postToAI<AnswerSubmitResponse>({
        userId,
        path: "/interview/answer",
        body: payload as unknown as Record<string, unknown>,
    });
}

export async function aiGetSummary(
    userId: string,
    payload: SummaryRequest
): Promise<SessionSummaryResponse> {
    return postToAI<SessionSummaryResponse>({
        userId,
        path: "/interview/summary",
        body: payload as unknown as Record<string, unknown>,
    });
}

export async function aiStartDSAInterview(
    userId: string,
    payload: DSAStartRequest
): Promise<DSAStartResponse> {
    return postToAI<DSAStartResponse>({
        userId,
        path: "/interview/dsa-start",
        body: payload as unknown as Record<string, unknown>,
    }, DSA_AI_TIMEOUT_MS);
}

export async function aiEvaluateDSAInterview(
    userId: string,
    payload: DSAEvaluateRequest
): Promise<DSAEvaluateResponse> {
    return postToAI<DSAEvaluateResponse>({
        userId,
        path: "/interview/dsa-evaluate",
        body: payload as unknown as Record<string, unknown>,
    }, DSA_AI_TIMEOUT_MS);
}

export async function aiGetDSASummary(
    userId: string,
    payload: DSASummaryRequest
): Promise<SessionSummaryResponse> {
    return postToAI<SessionSummaryResponse>({
        userId,
        path: "/interview/dsa-summary",
        body: payload as unknown as Record<string, unknown>,
    }, DSA_AI_TIMEOUT_MS);
}

// ─── Resume Types ─────────────────────────────────────────────────────────────

export interface ResumeAIResult {
    parsed_resume: {
        name?:            string;
        email?:           string;
        phone?:           string;
        location?:        string;
        summary?:         string;
        skills?:          any[];
        experience?:      any[];
        projects?:        any[];
        education?:       any[];
        certifications?:  any[];
        languages?:       any[];
        achievements?:    any[];
        coding_profiles?: any[];
    };
    skills_analysis: Record<string, any>;
    score: {
        overall_score?: number;
        grade?:         string;
        breakdown?:     Record<string, any>;
        deductions?:    string[];
        strengths?:     any[];
        weaknesses?:    any[];
        verdict?:       string;
    };
    ats: {
        ats_score?:       number;
        ats_grade?:       string;
        will_pass_ats?:   boolean;
        breakdown?:       Record<string, any>;
        recommendations?: any[];
    };
}

export async function aiExtractInterviewDocument(userId: string, file: Express.Multer.File): Promise<string> {
    const body = new FormData();
    body.append("file", new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
    const response = await fetch(`${AI_SERVICE_URL}/resume/extract-text`, {
        method: "POST",
        headers: { "X-User-Id": userId, "X-Internal-Key": INTERNAL_KEY },
        body,
        signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new AIServiceHttpError(response.status, typeof result?.detail === "string" && response.status < 500
            ? result.detail : "Could not extract the uploaded document.");
    }
    const { text } = await response.json() as { text: string };
    return text;
}

export async function aiAnalyzeResumeFile(
    userId: string,
    fileBuffer: Buffer,
    filename: string,
    mimetype: string,
    targetRole?: string,
    jobDescription?: string
): Promise<ResumeAIResult> {
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(fileBuffer)], { type: mimetype });
    formData.append("file", blob, filename);
    if (targetRole) {
        formData.append("target_role", targetRole);
    }
    if (jobDescription) {
        formData.append("job_description", jobDescription);
    }

    const res = await fetch(`${AI_SERVICE_URL}/resume/analyze-file`, {
        method: "POST",
        headers: {
            "X-User-Id":      userId,
            "X-Internal-Key": INTERNAL_KEY,
        },
        body: formData,
    });

    if (!res.ok) {
        const error = await res.text();
        throw new Error(`Resume AI error [${res.status}]: ${error}`);
    }

    return res.json() as Promise<ResumeAIResult>;
}

export async function aiAnalyzeResumeText(
    userId: string,
    resumeText: string,
    targetRole?: string,
    jobDescription?: string
): Promise<ResumeAIResult> {
    const res = await fetch(`${AI_SERVICE_URL}/resume/analyze-text`, {
        method: "POST",
        headers: {
            "Content-Type":   "application/json",
            "X-User-Id":      userId,
            "X-Internal-Key": INTERNAL_KEY,
        },
        body: JSON.stringify({
            resume_text: resumeText,
            target_role: targetRole,
            job_description: jobDescription,
        }),
    });

    if (!res.ok) {
        const error = await res.text();
        throw new Error(`Resume AI error [${res.status}]: ${error}`);
    }

    return res.json() as Promise<ResumeAIResult>;
}

// ─── Roadmap Types ────────────────────────────────────────────────────────────

export interface GenerateRoadmapRequest {
    target_role: string;
    experience_level: string;
    current_skills: string[];
}

export interface RoadmapPhaseResource {
    type: string;
    title: string;
    url: string;
    is_free: boolean;
}

export interface RoadmapPhaseProject {
    title: string;
    description: string;
    tech_stack: string[];
}

export interface RoadmapPhase {
    phase_number: number;
    title: string;
    duration: string;
    goals: string[];
    skills_to_learn: string[];
    resources: RoadmapPhaseResource[];
    projects: RoadmapPhaseProject[];
}

export interface RoadmapAIResult {
    target_role: string;
    summary: string;
    estimated_timeline: string;
    skill_gaps: Array<{ skill: string; priority: string; reason: string }>;
    phases: RoadmapPhase[];
    certifications: Array<{ name: string; provider: string; priority: string; is_free: boolean }>;
    industry_insights: {
        demand_level: string;
        avg_salary_range: string;
        top_companies_hiring: string[];
        key_technologies: string[];
    };
}

export interface GenerateAssessmentsRequest {
    target_role: string;
    phase_number: number;
    phase_title: string;
    skills_to_learn: string[];
    goals: string[];
}

export interface MCQQuestion {
    question: string;
    options: string[];
    correct: number;
    explanation: string;
}

export interface AssessmentsAIResult {
    questions: MCQQuestion[];
}

export interface BulkAssessmentsPhaseInput {
    phase_number: number;
    phase_title: string;
    skills_to_learn: string[];
    goals: string[];
}

export interface GenerateAssessmentsBatchRequest {
    target_role: string;
    questions_per_phase: number;
    phases: BulkAssessmentsPhaseInput[];
}

export interface AssessmentsBatchItem {
    phase_number: number;
    phase_title: string;
    questions: MCQQuestion[];
}

export interface AssessmentsBatchAIResult {
    assessments: AssessmentsBatchItem[];
}

// ─── Roadmap service functions ────────────────────────────────────────────────

export async function aiGenerateRoadmap(
    userId: string,
    payload: GenerateRoadmapRequest
): Promise<RoadmapAIResult> {
    return postToAI<RoadmapAIResult>({
        userId,
        path: "/roadmap/generate",
        body: payload as unknown as Record<string, unknown>,
    }, ROADMAP_AI_TIMEOUT_MS);
}

export async function aiGenerateAssessments(
    userId: string,
    payload: GenerateAssessmentsRequest
): Promise<AssessmentsAIResult> {
    return postToAI<AssessmentsAIResult>({
        userId,
        path: "/roadmap/assessments/generate",
        body: payload as unknown as Record<string, unknown>,
    });
}

export async function aiGenerateAssessmentsBatch(
    userId: string,
    payload: GenerateAssessmentsBatchRequest
): Promise<AssessmentsBatchAIResult> {
    return postToAI<AssessmentsBatchAIResult>({
        userId,
        path: "/roadmap/assessments/bulk-generate",
        body: payload as unknown as Record<string, unknown>,
    }, ROADMAP_AI_TIMEOUT_MS);
}

// routes/interview.routes.ts
import { Router, type RequestHandler } from "express";
import {
    startInterview,
    submitAnswer,
    getSessionSummary,
    getInterviewHistory,
    getSessionDetail,
    runPythonCode,
    startDsaInterview,
    evaluateDsaInterview,
    getDsaSessionSummary,
    terminateSession,
} from "../controllers/interview.controllers";
import { requireAuth } from "../middleware/auth.middleware";
import { upload } from "../controllers/resume.controllers";

const router = Router();

// All interview routes require authentication
router.use(requireAuth);

const receiveFiles = upload.fields([
    { name: "resume", maxCount: 1 },
    { name: "jobDescriptionFile", maxCount: 1 },
]);

const interviewUpload: RequestHandler = (req, res, next) => {
    if (!req.is("multipart/form-data")) return next();
    receiveFiles(req, res, error => {
        if (error) {
            res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
                message: error.code === "LIMIT_FILE_SIZE" ? "Each file must be 10 MB or smaller." : "Upload one PDF or DOCX per field.",
            });
            return;
        }
        try {
            const options: unknown = JSON.parse(req.body.options);
            if (!options || typeof options !== "object" || Array.isArray(options)) throw new Error();
            req.body = options;
        } catch {
            res.status(400).json({ message: "Invalid interview setup." });
            return;
        }
        next();
    });
};

// Start a new interview session
// POST /interview/start
// Body: { role, level, interviewType, difficulty, questionCount, timerEnabled?, timePerQuestion?, mode? }
router.post("/start", interviewUpload, startInterview);

// Submit an answer for the current question
// POST /interview/answer
// Body: { sessionId, questionIndex, answer }
router.post("/answer", submitAnswer);
router.post("/terminate", terminateSession);

// Get the final AI summary for a completed session
// POST /interview/summary
// Body: { sessionId }
router.post("/summary", getSessionSummary);

// Get all past sessions for the logged-in user (history page)
// GET /interview/history
router.get("/history", getInterviewHistory);

// Get full detail for a single session (summary page / review)
// GET /interview/session/:sessionId
router.get("/session/:sessionId", getSessionDetail);

// Run Python code in playground
// POST /interview/run-python
router.post("/run-python", runPythonCode);
router.post("/dsa-start", interviewUpload, startDsaInterview);
router.post("/dsa-evaluate", evaluateDsaInterview);
router.post("/dsa-summary", getDsaSessionSummary);

export default router;

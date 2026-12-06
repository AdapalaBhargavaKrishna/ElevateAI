import { api } from './axios';

export interface ResumeAnalysis {
    analysisId: string;
    parsed_resume: {
        name?:            string;
        email?:           string;
        phone?:           string;
        location?:        string;
        summary?:         string;
        skills?:          string[];
        experience?:      unknown[];
        projects?:        unknown[];
        education?:       unknown[];
        certifications?:  unknown[];
        languages?:       string[];
        achievements?:    unknown[];
        coding_profiles?: unknown[];
    };
    skills_analysis: {
        technical_skills?:    string[];
        soft_skills?:         string[];
        tools?:               string[];
        programming_languages?: string[];
        skill_levels?:        Record<string, string>;
        in_demand_missing?:   string[];
        domain?:              string;
    };
    score: {
        overall_score?: number;
        grade?:         string;
        breakdown?:     Record<string, unknown>;
        deductions?:    string[];
        strengths?:     string[];
        weaknesses?:    string[];
        verdict?:       string;
    };
    ats: {
        ats_score?:       number;
        ats_grade?:       string;
        will_pass_ats?:   boolean;
        mode?:            'jd_match' | 'no_jd' | 'format_only';
        breakdown?:       Record<string, unknown>;
        recommendations?: string[];
    };
}

export interface ResumeHistoryItem {
    id:           string;
    fileName:     string | null;
    name:         string | null;
    overallScore: number | null;
    scoreGrade:   string | null;
    atsScore:     number | null;
    atsGrade:     string | null;
    scoreFeedback: string | null;
    skills: string[];
    scoreBreakdown: Record<string, { score?: number }>;
    createdAt:    string;
}

export interface ResumeAnalysisContext {
    targetRole?: string;
    jobDescription?: string;
}

type ParsedResume = ResumeAnalysis['parsed_resume'];
type SavedResume = Omit<ParsedResume, 'name' | 'email' | 'phone' | 'location' | 'summary' | 'coding_profiles'> & {
    id: string;
    fileName: string | null;
    createdAt: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    summary: string | null;
    codingProfiles: ParsedResume['coding_profiles'];
    skillsAnalysis: ResumeAnalysis['skills_analysis'];
    score: ResumeAnalysis['score'];
    ats: ResumeAnalysis['ats'];
};

export const resumeApi = {
    // Upload a PDF or DOCX file
    analyzeFile: async (file: File, context?: ResumeAnalysisContext): Promise<ResumeAnalysis> => {
        const formData = new FormData();
        formData.append("file", file);
        if (context?.targetRole) {
            formData.append("targetRole", context.targetRole);
        }
        if (context?.jobDescription) {
            formData.append("jobDescription", context.jobDescription);
        }
        const response = await api.post('/resume/analyze-file', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    importToUserInfo: async (file: File): Promise<{
        message: string;
        parsed_resume: ResumeAnalysis['parsed_resume'];
        importedProfile: Record<string, unknown>;
    }> => {
        const formData = new FormData();
        formData.append("file", file);
        const response = await api.post('/user-info/import-resume', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    // Paste resume as plain text
    analyzeText: async (resumeText: string, context?: ResumeAnalysisContext): Promise<ResumeAnalysis> => {
        const response = await api.post('/resume/analyze-text', {
            resumeText,
            targetRole: context?.targetRole,
            jobDescription: context?.jobDescription,
        });
        return response.data;
    },

    // All past analyses for the logged-in user
    getHistory: async (): Promise<{ analyses: ResumeHistoryItem[] }> => {
        const response = await api.get('/resume/history');
        return response.data;
    },

    // Full detail for a single analysis
    getDetail: async (analysisId: string): Promise<ResumeAnalysis & Pick<SavedResume, 'fileName' | 'createdAt'>> => {
        const { data } = await api.get<SavedResume>(`/resume/${encodeURIComponent(analysisId)}`);
        const { id, fileName, createdAt, skillsAnalysis, score, ats, codingProfiles, ...parsed } = data;
        return {
            analysisId: id, fileName, createdAt, score, ats, skills_analysis: skillsAnalysis,
            parsed_resume: {
                ...parsed,
                name: parsed.name ?? undefined,
                email: parsed.email ?? undefined,
                phone: parsed.phone ?? undefined,
                location: parsed.location ?? undefined,
                summary: parsed.summary ?? undefined,
                coding_profiles: codingProfiles,
            },
        };
    },
};

<div align="center">
  <img src="frontend/public/logo.png" alt="ElevateAI logo" width="180" />

  <h1>ElevateAI</h1>
  <p>AI career readiness and job matching</p>
</div>

[Live demo](https://elevateai-career.vercel.app/) · [Issues](../../issues)

ElevateAI helps job seekers improve their resumes, practice interviews, and find roles that match their skills. It combines resume and ATS feedback, adaptive mock interviews, and personalized learning roadmaps with a readiness score that tracks progress over time.

## Features

- **Resume analysis and version history** — Upload a PDF or DOCX for a rubric-based score, categorized skills, and improvement suggestions. LangGraph runs resume scoring and ATS analysis in parallel. Add a job description for a tailored ATS match, or compare the latest resume against an earlier version to see score and skill changes.
- **Adaptive mock interviews** — Use Standard setup to pick a category and role, or upload a resume to generate questions from your experience. Add a pasted or uploaded job description to focus on the role's requirements. Both document-based options choose topics from your uploads and skip the manual role and topic selectors. Resume and job-description uploads accept PDF and DOCX up to 10 MB each. Interview Coach offers Real and Practice modes, feedback, targeted follow-ups, and session review.
- **Learning roadmaps and assessments** — Generate a three- to six-phase plan with goals and resources based on your target role and current skills. LangGraph validates generated plans and quizzes and retries when constraints fail. Passing a phase assessment unlocks the next phase.
- **DSA playground** — Practice in the Monaco editor with JavaScript or Python, test cases, progressive hints, and AI feedback on code quality and complexity.
- **Readiness and analytics** — View a weighted score out of 100, resume score history, and interview performance by category. Resume history displays the overall score as a line and ATS scores as bars only for scored uploads. Resume analyses, completed interviews, and submitted assessments create historical readiness snapshots.
- **Job recommendations** — Explore roles that align with skills from your profile and latest resume. Filter live Adzuna and Remotive listings by country, work mode, and experience. TF-IDF cosine similarity ranks the filtered postings against career goals, skills, the latest resume, and recent interview strengths. Optional skill coverage boosts postings that mention skills found in the candidate profile.
- **Career assistant** — Stream responses over server-sent events. Use History to reopen a conversation, continue it, or delete selected chats or all chats after confirmation. Use Memory to manage preferences that carry across conversations.
- **Workspace navigation** — Use the pinned tools rail or open all tools from the grid menu. Press Ctrl+K or Cmd+K to jump to a signed-in tool.
- **Professional profile** — Manage skills, experience, education, projects, certifications, and social links, and share a public profile preview.

## Architecture

| Service | Local URL | Responsibility |
| --- | --- | --- |
| Next.js frontend | `http://localhost:3000` | Dashboard, interviews, resume analysis, roadmaps, jobs, and assistant |
| Express API | `http://localhost:5000` | JWT and Google OAuth, Prisma and PostgreSQL, user-scoped data, and assistant streaming proxy |
| FastAPI AI service | `http://127.0.0.1:8000` | LangGraph workflows, structured model calls, retrieval, and job ranking |

The browser calls Express. Express forwards AI requests to FastAPI with an `X-Internal-Key` header. Keep the shared key and provider credentials in the backend environments. The health check is public.

| Workflow | Primary provider | Fallback |
| --- | --- | --- |
| Resume analysis, interviews, roadmaps, and assessments | Gemini (`LLM_MODEL`, defaults to `gemini-2.5-flash`) | Groq (`openai/gpt-oss-20b`) |
| Streaming assistant | Groq (`openai/gpt-oss-20b`) | Gemini if the primary stream fails before it starts |

Structured workflows validate responses with Pydantic.

### Assistant context and memory

The assistant retrieves career context from the signed-in user's resume analyses, interview feedback, and roadmap. It uses `gemini-embedding-001` to rank career-context excerpts, with keyword matching as a fallback. Chat history stores the full transcript in PostgreSQL, and the assistant uses the latest 20 messages from the current conversation when answering.

Saved Memory is editable and stored separately from chats. Add an entry in **Memory** or type “Remember that…” and confirm the draft. Each account can save up to **20 entries and 3,000 characters total**. The assistant can retrieve up to three relevant memories with keyword matching, without a separate AI call. Only the retrieved excerpts add to the reply's input tokens. Deleting chat history leaves saved memories intact.

### How readiness is calculated

| Signal | Weight |
| --- | ---: |
| Interview performance | 35% |
| Resume rubric | 30% |
| Roadmap progress | 15% |
| Assessment pass rate | 10% |
| Profile completeness | 10% |

ElevateScore divides the weighted sum by the sum of the weights for available signals. An available score of zero counts. Snapshot history begins with new scored activity after the readiness migration.

### How job search uses its quota

Job listings are available in the signed-in workspace. Adzuna country feeds are cached for 24 hours per AI-service process. Remotive's remote feed is cached for 30 minutes. All regions combines remote listings with available cached country listings. Selecting a country can fetch that country's feed when the cache is cold. Result cards credit and link to the original source.

The live recommender computes TF-IDF from the postings that pass the filters. The conference paper's public resume and job-posting datasets describe an offline evaluation protocol. Live ranking runs without those datasets.

## Local setup

Use Node.js 20+, Python 3.11, and a PostgreSQL database. Run each service in its own terminal from the indicated directory.

### 1. FastAPI in `ai-services/`

Create and activate a virtual environment, then install the dependencies.

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

On macOS or Linux, activate it with `source venv/bin/activate`.

Create `ai-services/.env` with these settings.

```dotenv
GEMINI_API_KEY=your_gemini_key
GROQ_API_KEY=your_groq_key
LLM_MODEL=gemini-2.5-flash
INTERNAL_API_KEY=your_shared_server_secret
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
```

The Adzuna credentials enable country feeds. The Remotive remote feed works without them.

```bash
python -m uvicorn app.main:app --port 8000 --reload
```

### 2. Express in `api-services/`

Create `api-services/.env`. Use the same `INTERNAL_API_KEY` as FastAPI and use distinct signing secrets for access and refresh tokens. The current server initializes Google OAuth at startup, so provide an OAuth client ID, secret, and callback URL. Register the callback URL with the Google OAuth client.

```dotenv
PORT=5000
FRONTEND_URL=http://localhost:3000
AI_SERVICE_URL=http://127.0.0.1:8000
DATABASE_URL=postgresql://username:password@localhost:5432/elevateai
INTERNAL_API_KEY=your_shared_server_secret
JWT_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/auth/google/callback
```

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

### 3. Next.js in `frontend/`

Create `frontend/.env.local`.

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000
```

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Express and FastAPI both expose `/health`.

## Project layout

```text
frontend/             Next.js App Router UI
api-services/src/     Express routes, controllers, and FastAPI client
api-services/prisma/  PostgreSQL schema and migrations
ai-services/app/      LangGraph workflows, AI routing, and job ranking
ai-services/tests/    Python regression tests
```

## Verification

Run the Python tests from `ai-services/` after installing the service dependencies and configuring its environment. The existing HTTP fixtures expect a fixed internal key. Use that key only in the test process.

```powershell
python -m pip install pytest
$env:INTERNAL_API_KEY = 'qwertyguess'
try { python -m pytest -q } finally { Remove-Item Env:INTERNAL_API_KEY }
```

On macOS or Linux, run `INTERNAL_API_KEY=qwertyguess python -m pytest -q`.

Run the TypeScript check from both `api-services/` and `frontend/` after installing their dependencies and generating the Prisma client.

```bash
npx tsc --noEmit
```

## Deployment

The frontend is hosted on Vercel. The service setup targets Render, with a FastAPI deployment blueprint in [ai-services/render.yaml](ai-services/render.yaml). Set `NEXT_PUBLIC_API_URL` to the deployed Express URL, configure `FRONTEND_URL` and the Google OAuth callback for the deployed origins, and point Express at the deployed FastAPI service. Apply the Prisma migrations to the target PostgreSQL database before starting the updated API.

## License

Copyright © 2026 Bhargava Krishna. All rights reserved. See [LICENSE](LICENSE) for the repository's viewing and evaluation terms.

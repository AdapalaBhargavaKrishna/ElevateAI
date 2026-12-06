from fastapi import APIRouter, Header, HTTPException, UploadFile, File, Form
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel
from typing import Optional
from app.config import settings
from app.graphs import resume_graph

router = APIRouter(prefix="/resume", tags=["Resume"])


class ResumeTextRequest(BaseModel):
    resume_text: str
    target_role: Optional[str] = None
    job_description: Optional[str] = None


def _check_auth(key: str):
    if key != settings.INTERNAL_API_KEY:
        raise HTTPException(status_code=403, detail="Forbidden")


@router.post("/extract-text")
async def extract_document_text(
    file: UploadFile = File(...),
    x_internal_key: str = Header(..., alias="X-Internal-Key"),
):
    _check_auth(x_internal_key)
    max_bytes = 10 * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail="Files must be 10 MB or smaller.")
    try:
        text = await run_in_threadpool(resume_graph.extract_text, content, file.filename or "")
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=422, detail="Could not read the document. Upload a readable PDF or DOCX.") from error
    return {"text": text[:8000]}


@router.post("/analyze-file")
async def analyze_resume_file(
    file: UploadFile = File(...),
    target_role: Optional[str] = Form(default=None),
    job_description: Optional[str] = Form(default=None),
    x_user_id: str = Header(..., alias="X-User-Id"),
    x_internal_key: str = Header(..., alias="X-Internal-Key"),
):
    """
    Called by Node api-services only — NOT the frontend directly.
    Accepts PDF or DOCX. Returns full AI analysis. No DB here.
    """
    _check_auth(x_internal_key)

    filename = file.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext not in {"pdf", "docx"}:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '.{ext}'. Upload PDF or DOCX."
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        result = await resume_graph.analyze(
            file_bytes=file_bytes,
            filename=filename,
            target_role=target_role,
            job_description=job_description,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/analyze-text")
async def analyze_resume_text(
    request: ResumeTextRequest,
    x_user_id: str = Header(..., alias="X-User-Id"),
    x_internal_key: str = Header(..., alias="X-Internal-Key"),
):
    """
    Called by Node api-services only.
    Accepts plain text. Returns full AI analysis. No DB here.
    """
    _check_auth(x_internal_key)

    try:
        result = await resume_graph.analyze(
            resume_text=request.resume_text,
            target_role=request.target_role,
            job_description=request.job_description,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/ping")
def ping():
    return {"message": "Resume AI running"}

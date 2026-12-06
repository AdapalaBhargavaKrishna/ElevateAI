from io import BytesIO
from unittest.mock import patch

from docx import Document
from fastapi.testclient import TestClient

from app import schemas
from app.config import settings
from app.main import app


def test_resume_and_job_description_ground_interview_questions():
    client = TestClient(app)
    headers = {"X-Internal-Key": settings.INTERNAL_API_KEY, "X-User-Id": "fixture-user"}
    document = Document()
    document.add_paragraph("Built a Python inventory service.")
    content = BytesIO()
    document.save(content)

    upload = client.post("/resume/extract-text", headers=headers, files={
        "file": ("resume.docx", content.getvalue(),
                 "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    })
    assert upload.status_code == 200
    assert upload.json()["text"] == "Built a Python inventory service."
    assert client.post("/resume/extract-text", files={
        "file": ("resume.docx", content.getvalue()),
    }, headers={"X-Internal-Key": "wrong-key"}).status_code == 403

    def check_prompt(messages):
        assert any("Do not assume a preset role" in message.content for message in messages)
        assert "Built a Python inventory service." in messages[-1].content
        assert "Design PostgreSQL schemas." in messages[-1].content
        return schemas.QuestionListResponse(questions=[
            schemas.QuestionOut(question_text="How would you design the schema for your inventory service?"),
        ])

    with patch("app.graphs.interview_graph.get_structured_llm") as model:
        model.return_value.invoke.side_effect = check_prompt
        interview = client.post("/interview/start", headers=headers, json={
            "role": "Resume + job description", "level": "mid", "interview_type": "document",
            "difficulty": "medium", "question_count": 1,
            "resume_text": upload.json()["text"], "job_description": "Design PostgreSQL schemas.",
        })
    assert interview.status_code == 200
    assert "inventory service" in interview.json()["first_question"]["question_text"]

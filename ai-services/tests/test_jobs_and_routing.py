import asyncio

import httpx
from langchain_core.runnables import RunnableLambda
from pydantic import BaseModel

from app.core import llm
from app.routers import jobs


def test_job_filters_apply_before_ranking():
    def remote(title, location):
        return jobs.normalize({
            "title": title, "description": "<p>Python and Postgres</p>",
            "candidate_required_location": location,
            "url": f"https://remotive.com/jobs/{location}/{title.replace(' ', '-')}",
        }, "")

    listings = [remote("Senior Engineer", "Canada"), remote("Junior Engineer", "India"),
                remote("Senior Engineer", "Worldwide")]
    search = jobs.Search(country="in", experience="senior", profile="Python PostgreSQL")
    result = list(jobs.rank(listings, search))
    assert len(result) == 1
    assert result[0]["location"] == "Worldwide"
    assert result[0]["matchedSkills"] == ["postgresql", "python"]
    search.skill_coverage = False
    assert result[0]["matchScore"] > list(jobs.rank(listings, search))[0]["matchScore"]


def test_concurrent_country_searches_share_one_provider_call(monkeypatch):
    calls = []

    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def get(self, url, **kwargs):
            calls.append(url)
            await asyncio.sleep(0)
            return httpx.Response(200, json={"results": []}, request=httpx.Request("GET", url))

    monkeypatch.setattr(jobs, "cache", {})
    monkeypatch.setattr(jobs, "locks", {})
    monkeypatch.setattr(jobs.settings, "ADZUNA_APP_ID", "fixture")
    monkeypatch.setattr(jobs.settings, "ADZUNA_APP_KEY", "fixture")
    monkeypatch.setattr(jobs.httpx, "AsyncClient", Client)

    async def search_twice():
        return await asyncio.gather(jobs.listings("in"), jobs.listings("in"))

    assert asyncio.run(search_twice()) == [([], None), ([], None)]
    assert len(calls) == 1


def test_schema_failure_falls_back_to_groq(monkeypatch):
    class Output(BaseModel):
        value: int

    class Provider:
        def __init__(self, value):
            self.value = value

        def with_structured_output(self, schema):
            return RunnableLambda(lambda _: schema.model_validate(self.value))

    monkeypatch.setattr(llm, "_build_gemini", lambda *_: Provider({"value": "invalid"}))
    monkeypatch.setattr(llm, "_build_groq", lambda *_: Provider({"value": 7}))
    assert llm.get_structured_llm(Output, "roadmap").invoke("example") == Output(value=7)

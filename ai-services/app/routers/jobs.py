import asyncio
import html
import math
import re
from collections import Counter
from time import monotonic
from typing import Literal
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from app.config import settings

router = APIRouter(prefix="/jobs")
COUNTRIES = {"in": "India", "us": "United States", "gb": "United Kingdom",
             "ca": "Canada", "au": "Australia", "de": "Germany", "fr": "France",
             "nl": "Netherlands", "sg": "Singapore"}
REGION_ALIASES = {"us": ("USA", "US"), "gb": ("UK",), "au": ("Australia",)}
SKILL_ALIASES = {
    "javascript": ("javascript", "js"), "typescript": ("typescript",),
    "python": ("python",), "java": ("java",), "c++": ("c++",), "c#": ("c#",),
    "react": ("react", "react.js", "reactjs"), "node.js": ("node.js", "nodejs"),
    "next.js": ("next.js", "nextjs"), "sql": ("sql",), "postgresql": ("postgresql", "postgres"),
    "mongodb": ("mongodb",), "redis": ("redis",), "docker": ("docker",),
    "kubernetes": ("kubernetes", "k8s"), "aws": ("aws", "amazon web services"),
    "azure": ("microsoft azure", "azure"), "gcp": ("gcp", "google cloud"),
    "fastapi": ("fastapi",), "django": ("django",), "git": ("git",),
    "machine learning": ("machine learning",), "excel": ("excel", "microsoft excel"),
    "power bi": ("power bi", "powerbi"), "tableau": ("tableau",), "figma": ("figma",),
}
cache = {}
locks = {}
adzuna_paused_until = 0.0
ADZUNA_CACHE_SECONDS = 24 * 60 * 60
REMOTIVE_CACHE_SECONDS = 30 * 60
STALE_CACHE_SECONDS = 24 * 60 * 60


class Search(BaseModel):
    country: str = Field(default="", max_length=2)
    mode: Literal["any", "remote", "hybrid", "onsite"] = "any"
    experience: Literal["any", "entry", "mid", "senior"] = "any"
    profile: str = Field(default="", max_length=6000)
    skills: list[str] = Field(default_factory=list, max_length=150)
    skill_coverage: bool = True


def plain(value):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", str(value or ""))).split())


def normalize(row, country):
    remote = not country
    title = plain(row.get("title"))
    description = plain(row.get("description"))[:1500]
    location = plain(row.get("candidate_required_location") if remote else row.get("location", {}).get("display_name"))
    url = row.get("url") if remote else row.get("redirect_url")
    if not isinstance(url, str) or urlsplit(url).scheme not in {"http", "https"} or not urlsplit(url).hostname or not title:
        return None
    label = f"{title} {description}"
    mode = "remote" if remote else "unspecified"
    if not remote:
        for name, pattern in (("hybrid", r"\bhybrid\b"), ("onsite", r"\bon[ -]?site\b"), ("remote", r"\bremote\b")):
            if re.search(pattern, title, re.I) or re.search(pattern, label[:400], re.I):
                mode = name
                break
    return {"title": title, "description": description, "url": url, "country": country,
            "location": location, "mode": mode, "source": "Remotive" if remote else "Adzuna",
            "company": plain(row.get("company_name") if remote else row.get("company", {}).get("display_name"))}


async def listings(country):
    global adzuna_paused_until
    async with locks.setdefault(country, asyncio.Lock()):
        now = monotonic()
        expires, retry_at, previous = cache.get(country, (0, 0, []))
        if now >= expires + STALE_CACHE_SECONDS:
            previous = []
        if now < expires:
            return previous, None
        if now < retry_at or (country and now < adzuna_paused_until):
            return previous, "Adzuna" if country else "Remotive"
        if country and not (settings.ADZUNA_APP_ID.strip() and settings.ADZUNA_APP_KEY.strip()):
            return previous, "Adzuna"
        url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1" if country else "https://remotive.com/api/remote-jobs"
        params = {"app_id": settings.ADZUNA_APP_ID, "app_key": settings.ADZUNA_APP_KEY,
                  "results_per_page": 50} if country else {}
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.get(url, params=params)
                if country and response.status_code == 429:
                    retry_after = response.headers.get("retry-after", "")
                    adzuna_paused_until = now + (max(3600, int(retry_after)) if retry_after.isdecimal() else 3600)
                response.raise_for_status()
                rows = response.json()["results" if country else "jobs"]
                jobs = [job for row in rows if (job := normalize(row, country))]
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
            cache[country] = (expires, now + 600, previous)
            return previous, "Adzuna" if country else "Remotive"
        cache[country] = (now + (ADZUNA_CACHE_SECONDS if country else REMOTIVE_CACHE_SECONDS), 0, jobs)
        return jobs, None


def matches(job, search):
    if search.country and job["country"] != search.country:
        eligible = ("Worldwide", COUNTRIES[search.country], *REGION_ALIASES.get(search.country, ()))
        if job["country"] or not any(re.fullmatch(re.escape(region), part.strip(), re.I)
                                     for part in re.split(r"[,;/]", job["location"]) for region in eligible):
            return False
    if search.mode != "any" and search.mode != job["mode"]:
        return False
    patterns = {"entry": r"\b(junior|entry.level|graduate|intern)\b",
                "mid": r"\b(mid.level|intermediate)\b", "senior": r"\b(senior|sr\.?|lead|principal|staff)\b"}
    return search.experience == "any" or bool(re.search(patterns[search.experience], job["title"], re.I))


def rank(jobs, search):
    unique = {job["url"]: job for job in jobs if matches(job, search)}
    documents = [f'{job["title"]} {job["description"]}'.casefold() for job in unique.values()]
    terms = [Counter(re.findall(r"[\w+#.]+", doc)) for doc in documents]
    frequency = Counter(word for counts in terms for word in counts)

    def vector(counts):
        return {word: (1 + math.log(count)) * (1 + math.log((1 + len(terms)) / (1 + frequency[word])))
                for word, count in counts.items() if word in frequency}

    query = vector(Counter(re.findall(r"[\w+#.]+", search.profile.casefold())))
    query_norm = math.sqrt(sum(value * value for value in query.values()))
    skills = extract_skills(" ".join(search.skills).casefold() + " " + search.profile.casefold())
    for job, doc, counts in zip(unique.values(), documents, terms):
        weights = vector(counts)
        norm = query_norm * math.sqrt(sum(value * value for value in weights.values()))
        similarity = sum(value * weights.get(word, 0) for word, value in query.items()) / norm if norm else 0
        required = extract_skills(doc)
        matched = skills & required
        coverage = len(matched) / len(required) if required else 0
        score = similarity + (0.2 * coverage if search.skill_coverage else 0)
        yield {**job, "matchedSkills": sorted(matched), "matchScore": round(score, 4)}


def extract_skills(document):
    return {skill for skill, aliases in SKILL_ALIASES.items()
            if any(re.search(r"(?<![\w+#])" + re.escape(alias) + r"(?![\w+#])", document) for alias in aliases)}


@router.post("/search")
async def search_jobs(search: Search, x_internal_key: str = Header(...)):
    if x_internal_key != settings.INTERNAL_API_KEY:
        raise HTTPException(403, "Forbidden")
    if search.country and search.country not in COUNTRIES:
        raise HTTPException(422, "Unsupported country")
    sources = []
    if search.country and search.mode != "remote":
        sources.append(search.country)
    if search.mode in {"any", "remote"}:
        sources.append("")
    feeds = await asyncio.gather(*(listings(source) for source in sources))
    jobs = [job for results, _ in feeds for job in results]
    if not search.country and search.mode != "remote":
        now = monotonic()
        for country in COUNTRIES:
            expires, _, cached = cache.get(country, (0, 0, []))
            if now < expires + STALE_CACHE_SECONDS:
                jobs.extend(cached)
    ranked = sorted(rank(jobs, search), key=lambda job: job["matchScore"], reverse=True)
    return {"jobs": ranked[:25], "unavailableSources": [source for _, source in feeds if source]}

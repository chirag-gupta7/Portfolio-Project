"""Build a public-safe JavaScript data bundle from the private candidate JSON."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).parent


def read_json(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8-sig"))


def project_record(project):
    portfolio = project.get("portfolio") or {}
    name = project.get("name") or project.get("id", "Project").replace("-", " ").title()
    description = (
        project.get("tagline")
        or project.get("llm_brief")
        or project.get("description")
        or portfolio.get("reason")
        or ""
    )
    bullets = (
        portfolio.get("resume_bullets")
        or project.get("resume_xyz_bullets")
        or project.get("xyz_bullets")
        or []
    )
    if not description and bullets:
        description = bullets[0].get("text") or bullets[0].get("bullet") or ""
    if len(description) > 290:
        description = description[:287].rsplit(" ", 1)[0] + "…"

    points = []
    for bullet in bullets:
        text = bullet.get("text") or bullet.get("bullet") or ""
        if text and text not in points:
            points.append(text)
        if len(points) == 3:
            break

    stack = project.get("stack") or []
    if isinstance(stack, dict):
        stack = [item for values in stack.values() if isinstance(values, list) for item in values]
    stack = [str(item) for item in stack if item]
    facts = " ".join([name, description, *stack]).lower()
    categories = []
    if any(word in facts for word in ("backend", "api", "flask", "fastapi", "postgres", "python", "webhook")):
        categories.append("backend")
    if any(word in facts for word in ("ai", "ml", "machine learning", "llm", "vision", "classifier", "analytics")):
        categories.append("ai")
    if any(word in facts for word in ("security", "hmac", "phishing", "cryptography", "crypto", "trading", "binance")):
        categories.append("security")

    links = portfolio.get("links") or {}
    live_url = project.get("live_url") or links.get("live")
    repo_url = project.get("repo_url") or project.get("repo") or links.get("repository")
    if isinstance(live_url, str) and live_url.startswith(("https://", "http://")):
        categories.append("live")
    project_links = [
        [label, url]
        for label, url in (("live ↗", live_url), ("code ↗", repo_url))
        if isinstance(url, str) and url.startswith(("https://", "http://"))
    ]

    images = {
        "type-master": "assets/images/projects/typemaster/cover-art.svg",
        "smartmeet-ai": "assets/images/projects/smartmeet-ai/cover-art.svg",
        "webhook-relay": "assets/images/projects/webhook-relay/cover-art.svg",
        "taskflow-api": "assets/images/projects/taskflow-api/cover-art.svg",
        "heart-disease-detection": "assets/images/projects/heart-disease/cover-art.svg",
        "binance-trading-bot": "assets/images/projects/trading-bot/cover-art.svg",
        "whiteboard-app": "assets/images/projects/whiteboard/cover-art.svg",
        "photo-recognizer": "assets/images/projects/photo-recognizer/cover-art.svg",
        "qr-code-generator": "assets/images/projects/qr-generator/cover-art.svg",
        "mcp-website": "assets/images/projects/mcp-research/cover-art.svg",
    }
    return {
        "id": project.get("id") or re.sub(r"[^a-z0-9-]", "-", name.lower()),
        "name": name,
        "cls": "s4" if project.get("id") in {"type-master", "smartmeet-ai", "webhook-relay"} else "s2",
        "cat": categories,
        "tags": stack[:2],
        "hot": "LIVE" if "live" in categories else None,
        "img": images.get(project.get("id")),
        "alt": name + " project illustration",
        "what": description or "Project details and source available on GitHub.",
        "points": points,
        "metrics": [],
        "stack": stack[:8],
        "links": project_links,
    }


def build_content():
    profile = read_json("full-profile.json")
    internships = read_json("internships.json")
    projects = read_json("projects.json")
    opensource = read_json("opensource.json")

    experience = []
    for item in internships.get("internships", []):
        classification = item.get("employment_classification")
        dates = item.get("dates_structured", {}).get("display") or item.get("dates", "")
        if item.get("id") == "primetrade-python-developer-intern":
            dates = "Two approximately three-month blocks · exact dates unresolved"
        elif item.get("id") == "grozoom-ventures":
            dates = "Dates not recorded"
        elif item.get("id") == "labmentix-python-development-intern":
            dates = "Jul–Dec 2026 · candidate-confirmed dates"

        bullets = [bullet.get("text", "") for bullet in item.get("resume_bullets", [])[:3]]
        if item.get("id") == "labmentix-python-development-intern":
            bullets.append("Local implementation inspected; shared-branch merge and deployment are not verified.")
        experience.append(
            {
                "when": dates + (" · ASSIGNMENT" if classification == "assignment" else " · INTERNSHIP"),
                "role": item.get("role", ""),
                "org": "@ " + item.get("company", ""),
                "bullets": [bullet for bullet in bullets if bullet],
            }
        )

    merged_prs = []
    for item in opensource.get("merged_upstream", []):
        bullets = item.get("resume_xyz_bullets") or []
        summary = (
            (bullets[0].get("bullet") if bullets else None)
            or item.get("scope")
            or item.get("title", "")
        )
        if len(summary) > 240:
            summary = summary[:237].rsplit(" ", 1)[0] + "…"
        merged_prs.append(
            {
                "id": item.get("id"),
                "title": item.get("title"),
                "url": item.get("url"),
                "repo": (item.get("id") or "").split("#")[0],
                "date": (item.get("merged_at") or "")[:10],
                "summary": summary,
            }
        )

    skills = []
    for values in profile.get("skills", {}).values():
        for skill in values:
            if skill not in skills:
                skills.append(skill)

    education = profile.get("education", {})
    identity = profile.get("identity", {})
    listed_projects = [
        project
        for project in projects.get("flagships", []) + projects.get("more_projects", [])
        # The source explicitly says these associated repositories lack established candidate contributions.
        if not project.get("id", "").startswith("labmentix-")
    ]
    data = {
        "profile": {
            "name": identity.get("name"),
            "location": identity.get("city"),
            "degree": education.get("degree"),
            "university": education.get("university"),
            "graduation": education.get("graduation"),
            "cgpa": education.get("cgpa_value"),
            "cgpaDisplay": education.get("cgpa_resume_display"),
            "internshipCount": internships.get("meta", {}).get("relationship_count"),
            "projectCount": len(listed_projects),
            "mergedPrCount": len(merged_prs),
            "resumeEligiblePrCount": opensource.get("summary", {}).get(
                "resume_eligible_merged_contributions"
            ),
        },
        "whyHire": profile.get("bios", {}).get("why_hire_me", []),
        "projects": [
            project_record(project)
            for project in listed_projects
        ],
        "experience": experience,
        "openSource": merged_prs,
        "skills": skills,
    }
    return data


if __name__ == "__main__":
    content = build_content()
    output = ROOT / "site-content.js"
    output.write_text(
        "window.PORTFOLIO_DATA = "
        + json.dumps(content, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(
        f"Wrote {output.name}: {len(content['projects'])} projects, "
        f"{len(content['experience'])} experience records, "
        f"{len(content['openSource'])} merged PRs, {len(content['skills'])} skills."
    )

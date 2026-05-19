#!/usr/bin/env python3
"""
Job-leads pipeline for Vutukuri Sai Ganesh.

Architecture note: the sandbox cannot reach the open web. So Claude (live,
during the scheduled daily run) does the WebSearch + web_fetch, dumps the
findings to JSON files in logs/, and this script ingests/scores/writes.

Commands
--------
  python pipeline.py status
  python pipeline.py ingest-funding --file logs/funding_YYYY-MM-DD.json
  python pipeline.py ingest-jobs <slug> --file logs/jobs_<slug>_YYYY-MM-DD.json
  python pipeline.py due
  python pipeline.py score-write
  python pipeline.py archive          # mark companies past 90 days
  python pipeline.py refresh-tiers    # recompute tier on every company
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
HERE = Path(__file__).resolve().parent
PROFILE_PATH = HERE / "profile.json"
COMPANIES_PATH = HERE / "companies.json"
LEADS_ROOT = HERE / "job-leads"
LOGS_DIR = HERE / "logs"
LOGS_DIR.mkdir(exist_ok=True)


# ---------------------------------------------------------------------------
# Tier logic
# ---------------------------------------------------------------------------
HOT_RECHECK = 3
WARM_RECHECK = 7
COOL_RECHECK = 14


def days_since(date_str: str | None) -> int | None:
    if not date_str:
        return None
    try:
        d = datetime.fromisoformat(date_str.split("T")[0]).date()
    except ValueError:
        return None
    return (date.today() - d).days


def compute_tier(funding_date: str | None) -> str:
    d = days_since(funding_date)
    if d is None:
        return "warm"
    if d <= 14:
        return "hot"
    if d <= 60:
        return "warm"
    if d <= 90:
        return "cool"
    return "archive"


def is_due_today(company: dict[str, Any]) -> bool:
    tier = company.get("tier") or compute_tier((company.get("funding") or {}).get("date"))
    if tier == "archive":
        return False
    last_checked = company.get("last_checked")
    if not last_checked:
        return True
    try:
        lc = datetime.fromisoformat(last_checked.replace("Z", "+00:00")).date()
    except ValueError:
        return True
    elapsed = (date.today() - lc).days
    interval = {"hot": HOT_RECHECK, "warm": WARM_RECHECK, "cool": COOL_RECHECK}.get(tier, WARM_RECHECK)
    return elapsed >= interval


# ---------------------------------------------------------------------------
# Storage
# ---------------------------------------------------------------------------
def load_profile() -> dict[str, Any]:
    return json.loads(PROFILE_PATH.read_text(encoding="utf-8"))


def load_companies() -> dict[str, Any]:
    if not COMPANIES_PATH.exists():
        return {"companies": {}, "meta": {}}
    return json.loads(COMPANIES_PATH.read_text(encoding="utf-8"))


def save_companies(data: dict[str, Any]) -> None:
    data.setdefault("meta", {})
    data["meta"]["total_companies"] = len(data.get("companies", {}))
    data["meta"]["last_updated"] = datetime.now(timezone.utc).isoformat()
    COMPANIES_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    return s[:60] or "unknown"


# ---------------------------------------------------------------------------
# HTML -> text
# ---------------------------------------------------------------------------
class _Stripper(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._skip = 0
        self.parts: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript"}:
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in {"script", "style", "noscript"} and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip and data.strip():
            self.parts.append(data.strip())


def html_to_text(html: str) -> str:
    if not html:
        return ""
    p = _Stripper()
    try:
        p.feed(html)
    except Exception:
        pass
    return " ".join(p.parts)


# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
def log(msg: str) -> None:
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line)
    log_path = LOGS_DIR / f"{date.today().isoformat()}.log"
    with log_path.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


# ---------------------------------------------------------------------------
# Scoring
# ---------------------------------------------------------------------------
def score_job(job: dict[str, Any], company: dict[str, Any], profile: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    title = (job.get("title") or "").lower()
    location = (job.get("location") or "").lower()
    content = (html_to_text(job.get("content_html") or "") or "").lower()
    blob = f"{title} {content}"

    weights = profile.get("scoring_weights", {})
    role_w = weights.get("role_match", 35)
    sen_w = weights.get("seniority_match", 20)
    skill_w = weights.get("skill_overlap", 25)
    loc_w = weights.get("location_match", 15)
    fresh_w = weights.get("company_freshness", 5)

    breakdown: dict[str, Any] = {}

    # 1) Role
    roles = profile.get("role_families", {})
    role_score = 0
    role_hit = None
    for r in roles.get("primary", []):
        if r in title:
            role_score = role_w
            role_hit = r
            break
    if not role_hit:
        for r in roles.get("secondary", []):
            if r in title:
                role_score = int(role_w * 0.7)
                role_hit = r
                break
    if not role_hit:
        for r in roles.get("tertiary", []):
            if r in title:
                role_score = int(role_w * 0.4)
                role_hit = r
                break
    breakdown["role"] = {"score": role_score, "matched": role_hit}

    # 2) Seniority
    sen = profile.get("seniority", {})
    sen_score = sen_w
    reject_hit = None
    for rj in sen.get("reject", []):
        if rj in title:
            reject_hit = rj
            sen_score = 0
            break
    if not reject_hit:
        matched_target = any(ok in title for ok in sen.get("target", []))
        if matched_target:
            sen_score = sen_w
        else:
            sen_score = int(sen_w * 0.7)
    breakdown["seniority"] = {"score": sen_score, "rejected_keyword": reject_hit}

    # 3) Skill overlap
    skills = profile.get("skills", {})
    core_hits = [s for s in skills.get("core", []) if s in blob]
    sec_hits = [s for s in skills.get("secondary", []) if s in blob]
    skill_raw = len(core_hits) * 2 + len(sec_hits)
    skill_norm = min(skill_w, int(round(skill_raw * skill_w / 15)))
    breakdown["skills"] = {"score": skill_norm, "core_hits": core_hits[:10], "secondary_hits": sec_hits[:10]}

    # 4) Location
    loc_score = 0
    geo = profile.get("geography", {})
    target_countries = [c.lower() for c in geo.get("target_countries", [])]
    preferred_cities = [c.lower() for c in geo.get("preferred_cities", [])]
    loc_reason = "unclear"
    if any(c in location for c in preferred_cities):
        loc_score = loc_w
        loc_reason = "preferred_city"
    elif any(c in location for c in target_countries):
        loc_score = int(loc_w * 0.85)
        loc_reason = "target_country"
    elif "remote" in location:
        loc_score = int(loc_w * 0.75)
        loc_reason = "remote"
    elif any(c in location for c in ["europe", "emea"]):
        loc_score = int(loc_w * 0.6)
        loc_reason = "europe"
    elif any(c in location for c in ["united states", "usa ", "us only", "new york", "san francisco"]):
        loc_score = 0
        loc_reason = "us_only"
    else:
        loc_score = int(loc_w * 0.3)
        loc_reason = "unclear"
    breakdown["location"] = {"score": loc_score, "reason": loc_reason, "raw": location}

    # 5) Freshness
    fresh_score = 0
    funding = company.get("funding") or {}
    d = days_since(funding.get("date"))
    if d is not None:
        if d <= 14:
            fresh_score = fresh_w
        elif d <= 60:
            fresh_score = int(fresh_w * 0.7)
        elif d <= 90:
            fresh_score = int(fresh_w * 0.4)
    breakdown["freshness"] = {"score": fresh_score, "days_since_funding": d}

    total = role_score + sen_score + skill_norm + loc_score + fresh_score
    return total, breakdown


# ---------------------------------------------------------------------------
# Daily output
# ---------------------------------------------------------------------------
def write_daily_output(top_leads: list[dict[str, Any]], all_jobs: list[dict[str, Any]]) -> Path:
    today = date.today().isoformat()
    day_dir = LEADS_ROOT / today
    day_dir.mkdir(parents=True, exist_ok=True)

    lines = [f"# Job Leads — {today}", ""]
    lines.append(f"_Top {len(top_leads)} matches from {len(all_jobs)} job postings at VC-funded companies_")
    lines.append("")
    if not top_leads:
        lines.append("_No qualified leads today. The next daily run will check again._")
    for i, j in enumerate(top_leads, 1):
        c = j["company"]
        funding = c.get("funding") or {}
        lines.append(f"## {i}. {j.get('title','(no title)')} — {c['name']}")
        lines.append("")
        lines.append(f"- **Match score:** {j['score']}/100")
        lines.append(f"- **Location:** {j.get('location') or 'N/A'}")
        lines.append(f"- **Sector:** {c.get('sector') or 'N/A'} | **Geography:** {c.get('geography') or 'N/A'}")
        if funding.get("amount") or funding.get("round"):
            lines.append(f"- **Funding:** {funding.get('round') or ''} {funding.get('amount') or ''} ({funding.get('date') or '?'})")
        lines.append(f"- **Apply:** [{j.get('url') or 'link missing'}]({j.get('url') or '#'})")
        if funding.get("source_url"):
            lines.append(f"- **Funding article:** [{funding.get('source_title','source')}]({funding.get('source_url')})")
        bd = j.get("breakdown", {})
        skills = bd.get("skills", {})
        hits = (skills.get("core_hits") or []) + (skills.get("secondary_hits") or [])
        if hits:
            lines.append(f"- **Skill hits:** {', '.join(hits[:12])}")
        lines.append("")
    (day_dir / "summary.md").write_text("\n".join(lines), encoding="utf-8")

    # CSV
    csv_lines = ["company,sector,geography,role,location,score,funding_round,funding_amount,funding_date,apply_url"]
    for j in top_leads:
        c = j["company"]
        f = c.get("funding") or {}
        row = [
            c["name"], c.get("sector") or "", c.get("geography") or "",
            j.get("title") or "", j.get("location") or "", str(j["score"]),
            f.get("round") or "", f.get("amount") or "", f.get("date") or "", j.get("url") or "",
        ]
        csv_lines.append(",".join('"' + str(x).replace('"', '""') + '"' for x in row))
    (day_dir / "companies.csv").write_text("\n".join(csv_lines), encoding="utf-8")

    # Per-job files
    for j in top_leads:
        c = j["company"]
        cdir = day_dir / slugify(c["name"])
        cdir.mkdir(exist_ok=True)
        f = c.get("funding") or {}
        bd = j.get("breakdown", {})
        body = [
            f"# {j.get('title','(no title)')}",
            f"**Company:** {c['name']}  ",
            f"**Sector:** {c.get('sector') or 'N/A'}  ",
            f"**Geography:** {c.get('geography') or 'N/A'}  ",
            f"**Location:** {j.get('location') or 'N/A'}  ",
            f"**Match score:** {j['score']}/100",
            "",
            "## Funding context",
            f"- Round: {f.get('round') or 'N/A'}",
            f"- Amount: {f.get('amount') or 'N/A'}",
            f"- Date: {f.get('date') or 'N/A'}",
            f"- Source: [{f.get('source_title','')}]({f.get('source_url','#')})",
            "",
            "## Apply",
            f"[{j.get('url') or 'link missing'}]({j.get('url') or '#'})",
            "",
            "## Match breakdown",
            f"- Role: {bd.get('role', {}).get('score', 0)} (matched: {bd.get('role', {}).get('matched')})",
            f"- Seniority: {bd.get('seniority', {}).get('score', 0)} (rejected: {bd.get('seniority', {}).get('rejected_keyword')})",
            f"- Skills: {bd.get('skills', {}).get('score', 0)} core={bd.get('skills', {}).get('core_hits', [])} sec={bd.get('skills', {}).get('secondary_hits', [])}",
            f"- Location: {bd.get('location', {}).get('score', 0)} ({bd.get('location', {}).get('reason')})",
            f"- Freshness: {bd.get('freshness', {}).get('score', 0)} ({bd.get('freshness', {}).get('days_since_funding')} days since funding)",
            "",
            "## Job description (raw)",
            html_to_text(j.get("content_html") or "")[:6000] or "_no description provided_",
        ]
        (cdir / f"{slugify(j.get('title') or 'role')}.md").write_text("\n".join(body), encoding="utf-8")
    return day_dir


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------
def cmd_status(_args) -> None:
    data = load_companies()
    profile = load_profile()
    companies = data.get("companies", {})
    by_tier: dict[str, int] = {}
    by_sector: dict[str, int] = {}
    by_geo: dict[str, int] = {}
    for c in companies.values():
        t = c.get("tier") or compute_tier((c.get("funding") or {}).get("date"))
        by_tier[t] = by_tier.get(t, 0) + 1
        s = c.get("sector") or "Unknown"
        by_sector[s] = by_sector.get(s, 0) + 1
        g = c.get("geography") or "Unknown"
        by_geo[g] = by_geo.get(g, 0) + 1
    print(f"Candidate: {profile['candidate']['name']} ({profile['candidate']['location']})")
    print(f"Companies tracked: {len(companies)}")
    print("\nBy tier:")
    for t in ["hot", "warm", "cool", "archive"]:
        print(f"  {t}: {by_tier.get(t, 0)}")
    print("\nBy sector:")
    for s, n in sorted(by_sector.items(), key=lambda x: -x[1]):
        print(f"  {s}: {n}")
    print("\nBy geography:")
    for g, n in sorted(by_geo.items(), key=lambda x: -x[1]):
        print(f"  {g}: {n}")
    print(f"\nLast funding scrape: {data.get('meta', {}).get('last_funding_scrape', 'never')}")
    today_due = [s for s, c in companies.items() if is_due_today(c)]
    print(f"Companies due for re-check today: {len(today_due)}")


def cmd_ingest_funding(args) -> None:
    payload = json.loads(Path(args.file).read_text(encoding="utf-8"))
    items = payload["companies"] if isinstance(payload, dict) and "companies" in payload else payload
    data = load_companies()
    companies = data.setdefault("companies", {})
    added = 0
    updated = 0
    for raw in items:
        name = (raw.get("name") or "").strip()
        if not name:
            continue
        slug = raw.get("slug") or slugify(name)
        if slug in companies:
            c = companies[slug]
            new_f = raw.get("funding", {}) or {}
            old_f = c.setdefault("funding", {})
            if new_f.get("date") and (not old_f.get("date") or new_f["date"] > old_f["date"]):
                old_f.update({k: v for k, v in new_f.items() if v is not None})
            new_c = raw.get("careers", {}) or {}
            old_c = c.setdefault("careers", {})
            for k, v in new_c.items():
                if v and not old_c.get(k):
                    old_c[k] = v
            if raw.get("domain") and not c.get("domain"):
                c["domain"] = raw["domain"]
            c["tier"] = compute_tier(c.get("funding", {}).get("date"))
            updated += 1
        else:
            funding = raw.get("funding", {}) or {}
            companies[slug] = {
                "name": name,
                "slug": slug,
                "sector": raw.get("sector"),
                "geography": raw.get("geography"),
                "domain": raw.get("domain"),
                "funding": funding,
                "careers": raw.get("careers") or {"url": None, "ats": None, "ats_token": None},
                "tier": compute_tier(funding.get("date")),
                "last_checked": None,
                "jobs_seen": [],
                "jobs": [],
                "added_at": datetime.now(timezone.utc).isoformat(),
            }
            added += 1
    data.setdefault("meta", {})["last_funding_scrape"] = datetime.now(timezone.utc).isoformat()
    save_companies(data)
    log(f"Ingest funding: +{added} new, {updated} updated (total {len(companies)})")


def cmd_ingest_jobs(args) -> None:
    """Ingest only jobs that have been verified live (verified=true).

    Each job in the payload MUST include:
      - "verified": true            (apply URL was reached and role is still open)
      - "verified_at": ISO timestamp (when the check happened)
    Jobs missing either field are rejected with a count summary, so we never
    insert dead apply links into companies.json.
    """
    data = load_companies()
    if args.slug not in data.get("companies", {}):
        print(f"Unknown slug: {args.slug}")
        return
    c = data["companies"][args.slug]
    payload = json.loads(Path(args.file).read_text(encoding="utf-8"))
    jobs = payload["jobs"] if isinstance(payload, dict) and "jobs" in payload else payload
    existing = {j.get("id"): j for j in c.get("jobs") or []}
    seen_ids = set(c.get("jobs_seen") or [])
    fresh = 0
    accepted = 0
    rejected_unverified = 0
    rejected_closed = 0
    for j in jobs:
        # Hard requirement: must be explicitly verified live
        if j.get("verified") is not True:
            rejected_unverified += 1
            continue
        if not j.get("verified_at"):
            rejected_unverified += 1
            continue
        # Optional explicit closed flag from the verifier
        if j.get("closed") is True or (j.get("status") or "").lower() in {"closed", "filled", "expired", "removed"}:
            rejected_closed += 1
            continue
        jid = j.get("id") or slugify((j.get("title") or "") + (j.get("url") or ""))
        j["id"] = jid
        existing[jid] = j
        accepted += 1
        if jid not in seen_ids:
            fresh += 1
            seen_ids.add(jid)
    c["jobs"] = list(existing.values())
    c["jobs_seen"] = list(seen_ids)[:2000]
    c["last_checked"] = datetime.now(timezone.utc).isoformat()
    # ATS update if provided
    careers_update = payload.get("careers") if isinstance(payload, dict) else None
    if careers_update:
        c.setdefault("careers", {}).update({k: v for k, v in careers_update.items() if v})
    save_companies(data)
    log(f"Ingest jobs for {c['name']}: accepted={accepted} (+{fresh} new), rejected_unverified={rejected_unverified}, rejected_closed={rejected_closed}, open_total={len(c['jobs'])}")


def cmd_due(_args) -> None:
    data = load_companies()
    due = []
    for slug, c in data.get("companies", {}).items():
        if is_due_today(c):
            tier = c.get("tier") or compute_tier((c.get("funding") or {}).get("date"))
            due.append({
                "slug": slug,
                "name": c["name"],
                "domain": c.get("domain"),
                "tier": tier,
                "ats": (c.get("careers") or {}).get("ats"),
                "ats_token": (c.get("careers") or {}).get("ats_token"),
                "careers_url": (c.get("careers") or {}).get("url"),
            })
    due.sort(key=lambda x: ({"hot": 0, "warm": 1, "cool": 2}.get(x["tier"] or "warm", 3), 0 if x["ats"] else 1))
    print(json.dumps(due, indent=2))


def cmd_score_write(_args) -> None:
    profile = load_profile()
    data = load_companies()
    all_scored: list[dict[str, Any]] = []
    for slug, c in data.get("companies", {}).items():
        for j in c.get("jobs") or []:
            total, breakdown = score_job(j, c, profile)
            scored = dict(j)
            scored["score"] = total
            scored["breakdown"] = breakdown
            scored["company"] = {
                "name": c["name"], "slug": slug,
                "sector": c.get("sector"), "geography": c.get("geography"),
                "funding": c.get("funding"),
            }
            all_scored.append(scored)
    threshold = profile.get("scoring_thresholds", {}).get("min_total_score", 50)
    max_leads = profile.get("scoring_thresholds", {}).get("max_leads_per_day", 10)
    qualified = sorted([j for j in all_scored if j["score"] >= threshold], key=lambda j: j["score"], reverse=True)
    out_dir = write_daily_output(qualified[:max_leads], all_scored)
    log(f"Score-write: {len(qualified)} qualified / {len(all_scored)} total -> {out_dir}")


def cmd_archive(_args) -> None:
    data = load_companies()
    n = 0
    for c in data.get("companies", {}).values():
        if compute_tier((c.get("funding") or {}).get("date")) == "archive":
            c["tier"] = "archive"
            n += 1
    save_companies(data)
    print(f"Marked {n} companies as archive (>90 days since funding).")


def cmd_refresh_tiers(_args) -> None:
    data = load_companies()
    for c in data.get("companies", {}).values():
        c["tier"] = compute_tier((c.get("funding") or {}).get("date"))
    save_companies(data)
    print("Tiers refreshed.")


def cmd_prune_stale(args) -> None:
    """Remove jobs that Claude has re-verified as no longer open.

    Payload (JSON file):
      {
        "stale": {"<company-slug>": ["<job-id>", "<job-id>"]},
        "reason": "optional reason string for the log"
      }
    Jobs are removed from `jobs` (so they no longer get scored) but their IDs
    stay in `jobs_seen` so an unverified re-ingest can't add them back.
    """
    payload = json.loads(Path(args.file).read_text(encoding="utf-8"))
    stale = payload.get("stale", {})
    reason = payload.get("reason") or "verified closed by daily run"
    data = load_companies()
    total_removed = 0
    for slug, ids in stale.items():
        if slug not in data.get("companies", {}):
            log(f"  prune-stale: unknown slug {slug}, skipping")
            continue
        c = data["companies"][slug]
        before = len(c.get("jobs", []))
        c["jobs"] = [j for j in c.get("jobs") or [] if j.get("id") not in set(ids)]
        removed = before - len(c["jobs"])
        total_removed += removed
        if removed:
            c.setdefault("stale_log", []).append({
                "removed_ids": ids,
                "reason": reason,
                "at": datetime.now(timezone.utc).isoformat(),
            })
            log(f"  prune-stale: {c['name']} -{removed} stale jobs")
    save_companies(data)
    log(f"Prune-stale complete: {total_removed} jobs removed across {len(stale)} companies. Reason: {reason}")


def cmd_list_jobs(_args) -> None:
    """Print every open job currently in companies.json as compact JSON.
    Used by the daily run to know which existing jobs need re-verification."""
    data = load_companies()
    out = []
    for slug, c in data.get("companies", {}).items():
        for j in c.get("jobs") or []:
            out.append({
                "slug": slug,
                "company": c["name"],
                "job_id": j.get("id"),
                "title": j.get("title"),
                "url": j.get("url"),
                "verified_at": j.get("verified_at"),
            })
    print(json.dumps(out, indent=2))


def cmd_export(_args) -> None:
    """Copy pipeline data into frontend/public/data/ for the React dashboard."""
    frontend_data = HERE / "frontend" / "public" / "data"
    leads_out = frontend_data / "leads"
    logs_out = frontend_data / "logs"
    for d in [frontend_data, leads_out, logs_out]:
        d.mkdir(parents=True, exist_ok=True)

    import shutil
    shutil.copy(COMPANIES_PATH, frontend_data / "companies.json")
    shutil.copy(PROFILE_PATH, frontend_data / "profile.json")

    profile = load_profile()
    data = load_companies()
    all_scored = []
    for slug, c in data.get("companies", {}).items():
        for j in c.get("jobs") or []:
            total, breakdown = score_job(j, c, profile)
            scored = dict(j)
            scored["score"] = total
            scored["breakdown"] = breakdown
            scored["company"] = {
                "name": c["name"], "slug": slug,
                "sector": c.get("sector"), "geography": c.get("geography"),
                "funding": c.get("funding"), "tier": c.get("tier"),
            }
            all_scored.append(scored)

    threshold = profile.get("scoring_thresholds", {}).get("min_total_score", 50)
    max_leads = profile.get("scoring_thresholds", {}).get("max_leads_per_day", 10)
    qualified = sorted(
        [j for j in all_scored if j["score"] >= threshold],
        key=lambda j: j["score"], reverse=True,
    )[:max_leads]

    today = date.today().isoformat()
    day_file = leads_out / f"{today}.json"
    day_payload = {
        "date": today,
        "total_scored": len(all_scored),
        "qualified": len(qualified),
        "leads": qualified,
    }
    day_file.write_text(json.dumps(day_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    index_file = leads_out / "index.json"
    existing_dates = []
    if index_file.exists():
        try:
            existing_dates = json.loads(index_file.read_text(encoding="utf-8")).get("dates", [])
        except Exception:
            existing_dates = []
    existing_dates = [d for d in existing_dates if d.get("date") != today]
    top_score = qualified[0]["score"] if qualified else None
    existing_dates.insert(0, {"date": today, "count": len(qualified), "top_score": top_score})
    existing_dates.sort(key=lambda x: x["date"], reverse=True)
    index_payload = {
        "dates": existing_dates,
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }
    index_file.write_text(json.dumps(index_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    log_lines = []
    for lf in sorted(LOGS_DIR.glob("*.log"), reverse=True)[:3]:
        try:
            log_lines.extend(lf.read_text(encoding="utf-8").splitlines())
        except Exception:
            pass
    logs_payload = {
        "lines": log_lines[-300:],
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }
    (logs_out / "recent.json").write_text(
        json.dumps(logs_payload, indent=2, ensure_ascii=False), encoding="utf-8",
    )

    log(f"Export: {len(qualified)} leads -> {day_file.name} | {len(log_lines)} log lines")


def cmd_publish(_args) -> None:
    """Export data then git add / commit / push to origin main."""
    cmd_export(_args)

    def git(*args):
        result = subprocess.run(
            ["git", *args], cwd=HERE, capture_output=True, text=True,
        )
        if result.returncode != 0:
            raise RuntimeError(f"git {' '.join(args)} failed:\n{result.stderr.strip()}")
        return result.stdout.strip()

    today = date.today().isoformat()
    git("add",
        "companies.json",
        "frontend/public/data/companies.json",
        "frontend/public/data/profile.json",
        f"frontend/public/data/leads/{today}.json",
        "frontend/public/data/leads/index.json",
        "frontend/public/data/logs/recent.json",
    )
    status = git("status", "--porcelain")
    if not status:
        log("Publish: nothing changed, skipping commit.")
        return
    commit_msg = f"pipeline: daily update {today}"
    git("commit", "-m", commit_msg)
    git("push", "origin", "HEAD")
    log(f"Publish: pushed '{commit_msg}' to origin")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def main() -> None:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status").set_defaults(func=cmd_status)

    ing = sub.add_parser("ingest-funding")
    ing.add_argument("--file", required=True)
    ing.set_defaults(func=cmd_ingest_funding)

    ij = sub.add_parser("ingest-jobs")
    ij.add_argument("slug")
    ij.add_argument("--file", required=True)
    ij.set_defaults(func=cmd_ingest_jobs)

    sub.add_parser("due").set_defaults(func=cmd_due)
    sub.add_parser("score-write").set_defaults(func=cmd_score_write)
    sub.add_parser("archive").set_defaults(func=cmd_archive)
    sub.add_parser("refresh-tiers").set_defaults(func=cmd_refresh_tiers)

    ps = sub.add_parser("prune-stale")
    ps.add_argument("--file", required=True)
    ps.set_defaults(func=cmd_prune_stale)

    sub.add_parser("list-jobs").set_defaults(func=cmd_list_jobs)
    sub.add_parser("export").set_defaults(func=cmd_export)
    sub.add_parser("publish").set_defaults(func=cmd_publish)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()

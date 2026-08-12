#!/usr/bin/env python3
"""Parse Miami University articulation .docx files into JSON.

Expected folder layout (source of truth):
  data/
    electromechanical-and-automation/*.docx
    electrical-computer-and-robotics/*.docx
    mechanical-and-industrial/*.docx

Regenerate the app JSON with:
  pip install -r scripts/requirements.txt
  npm run parse
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

from docx import Document

# Miami uses 3-digit codes (ENG 111); many Ohio CCs use 4-digit (ENG 1100, ECON 2200).
COURSE_CODE_RE = re.compile(
    r"\b([A-Z]{2,6})\s*(\d{3,4}[A-Z]?)\b",
    re.IGNORECASE,
)
BRACKET_TAG_RE = re.compile(r"\[[^\]]*\]")
# Standard credit marker: (3)
CREDIT_HOURS_RE = re.compile(r"\((\d+)\)")
# Parenthetical that looks like it might be credits but isn't a plain integer
ODD_PAREN_RE = re.compile(r"\(([^)]+)\)")
ASTERISK_RE = re.compile(r"\*+")
TAKE_FROM_MIAMI_RE = re.compile(r"take\s+from\s+miami", re.IGNORECASE)
OR_SPLIT_RE = re.compile(r"\s+(?:or|OR|/)\s+|\n+")
HEADER_MARKERS = (
    "required course from miami",
    "foundation requirements",
    "engineering technology core",
    "distance courses offered",
    "special notes",
)

# Canonical concentration folders under data/
CONCENTRATIONS: list[tuple[str, str]] = [
    (
        "electromechanical-and-automation",
        "Electromechanical and Automation Engineering Technology",
    ),
    (
        "electrical-computer-and-robotics",
        "Electrical, Computer, and Robotics Engineering Technology",
    ),
    (
        "mechanical-and-industrial",
        "Mechanical and Industrial Engineering Technology",
    ),
]

# Collect diagnostics during a parse run
_warnings: list[str] = []


def warn(message: str) -> None:
    _warnings.append(message)
    print(f"Warning: {message}", file=sys.stderr)


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "college"


def extract_credit_hours_list(raw: str) -> list[int]:
    """Return all plain (n) credit markers in order of appearance."""
    return [int(m.group(1)) for m in CREDIT_HOURS_RE.finditer(raw or "")]


def flag_unparseable_credit_patterns(raw: str, context: str) -> None:
    """Warn on parentheticals that look credit-like but are not plain (n)."""
    if not raw:
        return
    for match in ODD_PAREN_RE.finditer(raw):
        inner = match.group(1).strip()
        if re.fullmatch(r"\d+", inner):
            continue
        # Skip OET / transfer tags already handled as brackets elsewhere;
        # parentheticals with letters+digits (e.g. OET codes without brackets) skip.
        if re.search(r"[A-Za-z]", inner) and not re.search(
            r"\b(?:cr|credit|credits|hrs?|hours?)\b", inner, re.IGNORECASE
        ):
            continue
        if re.search(r"\d", inner):
            warn(f"Unparseable credit pattern ({inner}) in {context}")


def credit_hours_for_segment(segment: str) -> int | None:
    hours = extract_credit_hours_list(segment)
    if not hours:
        return None
    # AND compounds in one option (e.g. CHM 141 (3) and CHM 144 (2)) sum;
    # a single marker is the course credit.
    return sum(hours)


def requirement_credit_hours(raw: str) -> int | None:
    """Miami-side requirement credits: first OR option, summing AND compounds."""
    if not raw:
        return None
    segments = [s.strip() for s in OR_SPLIT_RE.split(raw) if s.strip()]
    if not segments:
        segments = [raw]
    return credit_hours_for_segment(segments[0])


def clean_text(text: str) -> str:
    text = text.replace("\xa0", " ")
    text = BRACKET_TAG_RE.sub("", text)
    text = CREDIT_HOURS_RE.sub("", text)
    text = ASTERISK_RE.sub("", text)
    text = re.sub(r"\s+", " ", text).strip(" ,;-")
    return text


def extract_level(code: str) -> int:
    """Return the numeric course level (e.g. ENG 111 -> 111, ENT 301 -> 301)."""
    match = re.search(r"(\d{3,4})", code)
    return int(match.group(1)) if match else 0


def extract_courses(raw: str) -> list[dict[str, Any]]:
    """Extract course options from a cell, preserving OR alternatives and credits."""
    if not raw or TAKE_FROM_MIAMI_RE.search(raw):
        return []

    cleaned = clean_text(raw)
    if not cleaned:
        return []

    segments = [s.strip() for s in OR_SPLIT_RE.split(raw) if s.strip()]
    if len(segments) <= 1:
        segments = [raw]

    courses: list[dict[str, Any]] = []
    seen: set[str] = set()

    for segment in segments:
        is_otm = "*" in segment
        seg_hours = credit_hours_for_segment(segment)
        seg_clean = clean_text(segment)
        matches = list(COURSE_CODE_RE.finditer(seg_clean))
        if not matches:
            continue

        # Per-course hours from original segment (aligned by occurrence index)
        raw_hour_matches = list(CREDIT_HOURS_RE.finditer(segment))

        for i, match in enumerate(matches):
            code = f"{match.group(1).upper()} {match.group(2)}"
            if code in seen:
                continue
            seen.add(code)

            start = match.end()
            end = matches[i + 1].start() if i + 1 < len(matches) else len(seg_clean)
            title = seg_clean[start:end].strip(" ,;-")
            title = re.sub(r"^(?:and|or)\s+", "", title, flags=re.IGNORECASE)
            title = re.sub(r"\s+and\s+$", "", title, flags=re.IGNORECASE)

            course: dict[str, Any] = {
                "code": code,
                "title": title or code,
                "level": extract_level(code),
                "isOtm": is_otm,
            }
            if i < len(raw_hour_matches):
                course["creditHours"] = int(raw_hour_matches[i].group(1))
            elif seg_hours is not None and len(matches) == 1:
                course["creditHours"] = seg_hours

            courses.append(course)

    return courses


def primary_miami_course(raw: str) -> dict[str, Any] | None:
    courses = extract_courses(raw)
    if not courses:
        title = clean_text(raw)
        if not title:
            return None
        hours = requirement_credit_hours(raw)
        elective: dict[str, Any] = {"code": "ELECTIVE", "title": title, "level": 0}
        if hours is not None:
            elective["creditHours"] = hours
        return elective

    primary = courses[0]
    result: dict[str, Any] = {
        "code": primary["code"],
        "title": primary["title"],
        "level": primary["level"],
        "alternatives": [
            {
                "code": c["code"],
                "title": c["title"],
                "level": c["level"],
                **(
                    {"creditHours": c["creditHours"]}
                    if "creditHours" in c
                    else {}
                ),
            }
            for c in courses[1:]
        ]
        or None,
    }
    if "creditHours" in primary:
        result["creditHours"] = primary["creditHours"]
    return result


def format_cc_course(courses: list[dict[str, Any]], raw: str) -> dict[str, Any] | None:
    if not courses:
        return None

    cc_hours = requirement_credit_hours(raw)

    if len(courses) == 1:
        c = courses[0]
        out: dict[str, Any] = {
            "code": c["code"],
            "title": c["title"],
            "isOtm": c.get("isOtm", False),
            "options": None,
        }
        if "creditHours" in c:
            out["creditHours"] = c["creditHours"]
        elif cc_hours is not None:
            out["creditHours"] = cc_hours
        return out

    codes = " or ".join(c["code"] for c in courses)
    titles = " / ".join(f"{c['code']} {c['title']}" for c in courses)
    out = {
        "code": codes,
        "title": titles,
        "isOtm": any(c.get("isOtm") for c in courses),
        "options": [
            {
                "code": c["code"],
                "title": c["title"],
                "isOtm": c.get("isOtm", False),
                **(
                    {"creditHours": c["creditHours"]}
                    if "creditHours" in c
                    else {}
                ),
            }
            for c in courses
        ],
    }
    if cc_hours is not None:
        out["creditHours"] = cc_hours
    return out


def is_skip_row(miami_raw: str, cc_raw: str) -> bool:
    combined = f"{miami_raw} {cc_raw}".lower()
    if miami_raw.strip() == cc_raw.strip() and any(m in combined for m in HEADER_MARKERS):
        return True
    if any(miami_raw.lower().startswith(m) for m in HEADER_MARKERS):
        if not COURSE_CODE_RE.search(miami_raw) and "elective" not in miami_raw.lower():
            return True
    return False


def parse_table(table, prefix: str, source_label: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    idx = 1

    if table is None:
        warn(f"Empty/missing table ({prefix}) in {source_label}")
        return rows

    if len(table.rows) == 0:
        warn(f"Empty table ({prefix}) in {source_label}")
        return rows

    for row in table.rows:
        if len(row.cells) < 2:
            continue
        miami_raw = row.cells[0].text.strip()
        cc_raw = row.cells[1].text.strip()

        if is_skip_row(miami_raw, cc_raw):
            continue

        flag_unparseable_credit_patterns(
            miami_raw, f"{source_label} Miami cell ({prefix}-{idx})"
        )
        flag_unparseable_credit_patterns(
            cc_raw, f"{source_label} CC cell ({prefix}-{idx})"
        )

        miami = primary_miami_course(miami_raw)
        if miami is None:
            continue

        if miami.get("alternatives") is None:
            miami.pop("alternatives", None)

        cc_courses = extract_courses(cc_raw)
        if TAKE_FROM_MIAMI_RE.search(cc_raw) and not cc_courses:
            cc_course = None
        else:
            cc_course = format_cc_course(cc_courses, cc_raw)

        level = miami["level"]
        is_miami_only = level >= 300 or cc_course is None

        if TAKE_FROM_MIAMI_RE.search(cc_raw):
            is_miami_only = True
            cc_course = None

        req_hours = requirement_credit_hours(miami_raw)
        if req_hours is None and "creditHours" in miami:
            req_hours = miami["creditHours"]

        entry: dict[str, Any] = {
            "id": f"{prefix}-{idx}",
            "miamiCourse": miami,
            "ccCourse": cc_course,
            "isMiamiOnly": is_miami_only,
            "raw": {"miami": miami_raw, "cc": cc_raw},
        }
        if req_hours is not None:
            entry["creditHours"] = req_hours
            miami.setdefault("creditHours", req_hours)

        rows.append(entry)
        idx += 1

    if not rows:
        warn(f"Zero requirement rows parsed for {prefix} in {source_label}")

    return rows


def extract_college_meta(
    doc: Document, source: Path, concentration_name: str
) -> dict[str, str]:
    paras = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    name = source.stem
    program = concentration_name
    catalog_year = ""

    for p in paras:
        if p.lower().startswith("major:"):
            program = p.split(":", 1)[1].strip()
        if p.lower().startswith("catalog year:"):
            catalog_year = p.split(":", 1)[1].strip()
        if "community college" in p.lower() and len(p) < 120:
            name = p

    for i, p in enumerate(paras):
        if p.lower().endswith("from") and i + 1 < len(paras):
            name = paras[i + 1]
            break

    if not catalog_year:
        warn(f"Missing catalog year in {source.name}")

    return {
        "id": slugify(name),
        "name": name,
        "program": program,
        "catalogYear": catalog_year or "Unknown",
    }


def classify_tables(doc: Document) -> tuple[Any | None, Any | None]:
    foundation = None
    core = None
    body_tables = list(doc.tables)
    labels: list[str] = []
    for p in doc.paragraphs:
        t = p.text.strip().lower()
        if t.startswith("table 1"):
            labels.append("foundation")
        elif t.startswith("table 2"):
            labels.append("core")

    if len(body_tables) >= 1:
        foundation = body_tables[0]
    if len(body_tables) >= 2:
        core = body_tables[1]

    if labels and len(body_tables) >= len(labels):
        for i, label in enumerate(labels):
            if label == "foundation":
                foundation = body_tables[i]
            elif label == "core":
                core = body_tables[i]

    return foundation, core


def parse_docx(path: Path, concentration_id: str, concentration_name: str) -> dict[str, Any]:
    doc = Document(str(path))
    college = extract_college_meta(doc, path, concentration_name)
    foundation_table, core_table = classify_tables(doc)
    label = path.name

    if foundation_table is None and core_table is None:
        warn(f"No tables found in {label}")

    foundation = parse_table(foundation_table, "found", label)
    core = parse_table(core_table, "core", label)

    if not foundation and not core:
        warn(f"Zero rows total for {label}")

    return {
        "college": college,
        "concentrationId": concentration_id,
        "tables": {
            "foundationRequirements": foundation,
            "engineeringTechCore": core,
        },
    }


def discover_inputs(data_root: Path) -> list[tuple[str, str, Path]]:
    """Return (concentration_id, concentration_name, docx_path) triples."""
    found: list[tuple[str, str, Path]] = []
    for conc_id, conc_name in CONCENTRATIONS:
        folder = data_root / conc_id
        if not folder.is_dir():
            warn(f"Missing concentration folder: data/{conc_id}/")
            continue
        for path in sorted(folder.glob("*.docx")):
            found.append((conc_id, conc_name, path))
    return found


def main() -> None:
    global _warnings
    _warnings = []

    parser = argparse.ArgumentParser(
        description="Parse articulation .docx under data/<concentration>/ to JSON"
    )
    parser.add_argument(
        "inputs",
        nargs="*",
        type=Path,
        help="Optional explicit .docx paths (otherwise scans data/<concentration>/)",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("public/data/articulation_data.json"),
        help="Output JSON path",
    )
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    data_root = root / "data"

    # Group colleges by concentration
    by_conc: dict[str, list[dict[str, Any]]] = {cid: [] for cid, _ in CONCENTRATIONS}
    seen_ids: dict[str, str] = {}  # college id -> first source label

    def ingest(conc_id: str, conc_name: str, path: Path) -> None:
        print(f"Parsing [{conc_id}] {path.name}...")
        parsed = parse_docx(path, conc_id, conc_name)
        college_id = parsed["college"]["id"]
        key = f"{conc_id}/{college_id}"
        if key in seen_ids:
            warn(
                f"Duplicate college ID '{college_id}' in [{conc_id}] "
                f"({seen_ids[key]} and {path.name})"
            )
        else:
            seen_ids[key] = path.name
        by_conc[conc_id].append(parsed)

    if args.inputs:
        for path in args.inputs:
            path = path if path.is_absolute() else root / path
            parent = path.parent.name
            match = next(((cid, name) for cid, name in CONCENTRATIONS if cid == parent), None)
            if match is None:
                match = CONCENTRATIONS[0]
                warn(
                    f"{path.name} not under a concentration folder; "
                    f"assigning to {match[0]}"
                )
            conc_id, conc_name = match
            ingest(conc_id, conc_name, path)
    else:
        discovered = discover_inputs(data_root)
        if not discovered:
            print(
                "No .docx files found. Place files in data/<concentration>/ folders.",
                file=sys.stderr,
            )
            raise SystemExit(1)
        for conc_id, conc_name, path in discovered:
            ingest(conc_id, conc_name, path)

    concentrations = [
        {
            "id": conc_id,
            "name": conc_name,
            "colleges": by_conc[conc_id],
        }
        for conc_id, conc_name in CONCENTRATIONS
    ]

    total = sum(len(c["colleges"]) for c in concentrations)
    if total == 0:
        print("No colleges were parsed.", file=sys.stderr)
        raise SystemExit(1)

    output = args.output if args.output.is_absolute() else root / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    payload = {"concentrations": concentrations}
    output.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(
        f"Wrote {output} ({len(concentrations)} concentration(s), {total} college pathway(s))"
    )
    if _warnings:
        print(f"{len(_warnings)} warning(s) emitted.", file=sys.stderr)


if __name__ == "__main__":
    main()

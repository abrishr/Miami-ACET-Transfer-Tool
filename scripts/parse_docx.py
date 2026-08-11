#!/usr/bin/env python3
"""Parse Miami University articulation .docx files into JSON.

Expected folder layout:
  data/
    electromechanical-and-automation/*.docx
    electrical-computer-and-robotics/*.docx
    mechanical-and-industrial/*.docx
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from docx import Document

# Miami uses 3-digit codes (ENG 111); many Ohio CCs use 4-digit (ENG 1100, ECON 2200).
COURSE_CODE_RE = re.compile(
    r"\b([A-Z]{2,6})\s*(\d{3,4}[A-Z]?)\b",
    re.IGNORECASE,
)
BRACKET_TAG_RE = re.compile(r"\[[^\]]*\]")
CREDIT_HOURS_RE = re.compile(r"\(\d+\)")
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


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "college"


def clean_text(text: str) -> str:
    text = text.replace("\xa0", " ")
    text = BRACKET_TAG_RE.sub("", text)
    text = CREDIT_HOURS_RE.sub("", text)
    text = ASTERISK_RE.sub("", text)
    text = re.sub(r"\s+", " ", text).strip(" ,;-")
    return text


def extract_level(code: str) -> int:
    """Return the numeric course level (e.g. ENG 111 -> 111, ENT 301 -> 301, ENG 1100 -> 1100)."""
    match = re.search(r"(\d{3,4})", code)
    return int(match.group(1)) if match else 0


def extract_courses(raw: str) -> list[dict[str, Any]]:
    """Extract course options from a cell, preserving OR alternatives."""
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
        seg_clean = clean_text(segment)
        matches = list(COURSE_CODE_RE.finditer(seg_clean))
        if not matches:
            continue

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

            courses.append(
                {
                    "code": code,
                    "title": title or code,
                    "level": extract_level(code),
                    "isOtm": is_otm,
                }
            )

    return courses


def primary_miami_course(raw: str) -> dict[str, Any] | None:
    courses = extract_courses(raw)
    if not courses:
        title = clean_text(raw)
        if not title:
            return None
        return {"code": "ELECTIVE", "title": title, "level": 0}

    primary = courses[0]
    return {
        "code": primary["code"],
        "title": primary["title"],
        "level": primary["level"],
        "alternatives": [
            {"code": c["code"], "title": c["title"], "level": c["level"]}
            for c in courses[1:]
        ]
        or None,
    }


def format_cc_course(courses: list[dict[str, Any]], raw: str) -> dict[str, Any] | None:
    if not courses:
        return None

    if len(courses) == 1:
        c = courses[0]
        return {
            "code": c["code"],
            "title": c["title"],
            "isOtm": c.get("isOtm", False),
            "options": None,
        }

    codes = " or ".join(c["code"] for c in courses)
    titles = " / ".join(f"{c['code']} {c['title']}" for c in courses)
    return {
        "code": codes,
        "title": titles,
        "isOtm": any(c.get("isOtm") for c in courses),
        "options": [
            {"code": c["code"], "title": c["title"], "isOtm": c.get("isOtm", False)}
            for c in courses
        ],
    }


def is_skip_row(miami_raw: str, cc_raw: str) -> bool:
    combined = f"{miami_raw} {cc_raw}".lower()
    if miami_raw.strip() == cc_raw.strip() and any(m in combined for m in HEADER_MARKERS):
        return True
    if any(miami_raw.lower().startswith(m) for m in HEADER_MARKERS):
        if not COURSE_CODE_RE.search(miami_raw) and "elective" not in miami_raw.lower():
            return True
    return False


def parse_table(table, prefix: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    idx = 1

    for row in table.rows:
        if len(row.cells) < 2:
            continue
        miami_raw = row.cells[0].text.strip()
        cc_raw = row.cells[1].text.strip()

        if is_skip_row(miami_raw, cc_raw):
            continue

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

        rows.append(
            {
                "id": f"{prefix}-{idx}",
                "miamiCourse": miami,
                "ccCourse": cc_course,
                "isMiamiOnly": is_miami_only,
                "raw": {"miami": miami_raw, "cc": cc_raw},
            }
        )
        idx += 1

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

    foundation = parse_table(foundation_table, "found") if foundation_table else []
    core = parse_table(core_table, "core") if core_table else []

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
            continue
        for path in sorted(folder.glob("*.docx")):
            found.append((conc_id, conc_name, path))
    return found


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse articulation .docx to JSON")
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

    if args.inputs:
        for path in args.inputs:
            path = path if path.is_absolute() else root / path
            # Infer concentration from parent folder when possible
            parent = path.parent.name
            match = next(((cid, name) for cid, name in CONCENTRATIONS if cid == parent), None)
            if match is None:
                match = CONCENTRATIONS[0]
                print(f"Warning: {path.name} not under a concentration folder; "
                      f"assigning to {match[0]}")
            conc_id, conc_name = match
            print(f"Parsing [{conc_id}] {path.name}...")
            by_conc[conc_id].append(parse_docx(path, conc_id, conc_name))
    else:
        discovered = discover_inputs(data_root)
        if not discovered:
            raise SystemExit(
                "No .docx files found. Place files in data/<concentration>/ folders."
            )
        for conc_id, conc_name, path in discovered:
            print(f"Parsing [{conc_id}] {path.name}...")
            by_conc[conc_id].append(parse_docx(path, conc_id, conc_name))

    concentrations = [
        {
            "id": conc_id,
            "name": conc_name,
            "colleges": by_conc[conc_id],
        }
        for conc_id, conc_name in CONCENTRATIONS
    ]

    output = args.output if args.output.is_absolute() else root / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    payload = {"concentrations": concentrations}
    output.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    total = sum(len(c["colleges"]) for c in concentrations)
    print(
        f"Wrote {output} ({len(concentrations)} concentration(s), {total} college pathway(s))"
    )


if __name__ == "__main__":
    main()

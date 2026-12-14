"""Shared track/lesson path resolution for the canonical `tracks/` layout.

Every generation script uses this module so `Kids`, `kids`, and `tracks/Kids` all
resolve to the same real repo-relative folder, with its actual casing, rather than
preserving whatever casing the caller supplied. Track directories do not need a
roadmap for path and ledger operations; only roadmap readers require one.

Lesson 00 is the Track Templates lesson slot. Its files live in
`tracks/Track Templates/lessons/` and may carry a `_<title>` suffix after the
lesson number.
"""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
NOVEL_LESSON_DIR = ROOT / "tracks" / "Track Templates" / "lessons"


def resolve_track_dir(track: str) -> Path:
    raw = (track or "").strip()
    if not raw:
        raise ValueError("track is required")
    tracks = ROOT / "tracks"
    candidates = [raw]
    normalized = raw.replace("\\", "/").rstrip("/")
    if normalized.lower().startswith("tracks/"):
        candidates.append(normalized.split("/", 1)[1])
    for name in candidates:
        if not name:
            continue
        for child in tracks.iterdir() if tracks.exists() else ():
            if child.is_dir() and child.name.lower() == name.lower():
                # Always return the directory's real casing, never the caller's.
                return child
    for candidate in (tracks / raw, ROOT / raw):
        if candidate.is_dir():
            # Recover the real directory entry even on a case-insensitive filesystem.
            parent = candidate.parent
            for child in parent.iterdir():
                if child.name.lower() == candidate.name.lower():
                    return child
            return candidate
    raise FileNotFoundError(f'no track directory named "{raw}" under tracks/ or the repo root')


def track_rel(track: str) -> str:
    return resolve_track_dir(track).relative_to(ROOT).as_posix()


def lesson_dir(track: str, number: int = None) -> Path:
    if number == 0:
        directory = NOVEL_LESSON_DIR
    else:
        directory = resolve_track_dir(track) / "lessons"
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def _lesson_stem(directory: Path, number: int, slug: str = None) -> str:
    base = f"lesson_{number:02d}"
    if number != 0:
        return base
    if slug:
        safe_slug = str(slug).strip().replace("/", "_").replace("\\", "_")
        if safe_slug:
            return f"{base}_{safe_slug}"
    suffixes = set()
    for pattern in (f"{base}_*.pass0.txt", f"{base}_*.pass1.wip.html", f"{base}_*.pass1.html"):
        for path in directory.glob(pattern):
            suffixes.add(path.name[len(base) + 1:].split(".pass", 1)[0])
    if len(suffixes) == 1:
        return f"{base}_{suffixes.pop()}"
    if len(suffixes) > 1:
        choices = ", ".join(sorted(suffixes))
        raise ValueError(f"multiple lesson_00 title suffixes found ({choices}); pass the lesson slug")
    return base


def lesson_paths(track: str, number: int, slug: str = None) -> dict:
    directory = lesson_dir(track, number)
    stem = _lesson_stem(directory, number, slug)
    return {
        "dir": directory,
        "pass0": directory / f"{stem}.pass0.txt",
        "pass1_wip": directory / f"{stem}.pass1.wip.html",
        "pass1": directory / f"{stem}.pass1.html",
        "pass2_wip": directory / f"{stem}.pass2.wip.html",
        "pass2": directory / f"{stem}.pass2.html",
        "pass2_layout_wip": directory / f"{stem}.pass2.layout.wip",
        "pass2_layout": directory / f"{stem}.pass2.layout",
        "pass2_layout_json": directory / f"{stem}.pass2.layout.json",
        "pass3_wip": directory / f"{stem}_wip.html",
        "pass3_fail": directory / f"{stem}_FAIL.html",
        "pass3_optimized": directory / f"{stem}_optimized.html",
        "pass3_report": directory / f"{stem}.report.json",
        "final": directory / f"{stem}.html",
        "pass2_go": directory / f"{stem}.pass2.go",
        "pass3_go": directory / f"{stem}.pass3.go",
    }


def roadmap_lesson_numbers(track: str) -> list:
    text = (resolve_track_dir(track) / "roadmap.md").read_text(encoding="utf-8")
    return [int(n) for n in re.findall(r"^## \[(\d+)\]", text, re.M)]


def ledger_path(track: str, number: int = None) -> Path:
    if number == 0:
        return NOVEL_LESSON_DIR.parent / "track_ledger.json"
    return resolve_track_dir(track) / "track_ledger.json"
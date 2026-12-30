"""Build the Library's reading files from the source datasets.

Usage:
    python -I scripts/build_books.py <raw_dir> frontend/public/books

<raw_dir> must contain:
    ramayana.json  https://github.com/lakshaykumar-smartdata/Valmiki_Ramayan_Dataset
                   (data/Valmiki_Ramayan_Shlokas.json)
    en_kjv.json    https://github.com/thiagobodruk/bible  (json/en_kjv.json)
    en_web.json    https://github.com/thiagobodruk/bible  (json/en_web.json)

Output is split by chapter (Ramayana sarga, Bible book) so the reader only
downloads what it shows. Only the standard library is used.
"""

import json
import re
import sys
from collections import OrderedDict
from pathlib import Path

KANDAS = [
    "Bala Kanda",
    "Ayodhya Kanda",
    "Aranya Kanda",
    "Kishkindha Kanda",
    "Sundara Kanda",
    "Yuddha Kanda",
    "Uttara Kanda",
]

# English names and URL slugs in canonical order (the source abbreviations are Portuguese).
BIBLE_BOOKS = [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth",
    "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra",
    "Nehemiah", "Esther", "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon",
    "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
    "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah",
    "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
    "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians",
    "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon",
    "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude",
    "Revelation",
]


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def clean_text(s: str | None) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip()


def clean_web(v: str) -> str:
    """Fix the WEB export's spacing: 'world , that' -> 'world, that' and
    broken divine-name notes like 'God " (Elohim).' -> 'God'."""
    v = re.sub(r'\s*"\s*\((Elohim|Yahweh|El Shaddai|Adonai)\)\.?', "", v)
    v = re.sub(r"\s+([,.;:!?)\]’])", r"\1", v)
    v = re.sub(r"([(\[‘])\s+", r"\1", v)
    # Straight quotes: drop the space just inside an opening or closing quote.
    v = re.sub(r'(^|[\s(—])"\s+', r'\1"', v)
    v = re.sub(r'\s+"(?=[\s,.;:!?)—]|$)', '"', v)
    return re.sub(r"\s{2,}", " ", v).strip()


def build_ramayana(raw: Path, out: Path) -> int:
    records = json.loads((raw / "ramayana.json").read_text(encoding="utf-8-sig"))
    sargas: "OrderedDict[tuple[int, int], list[dict]]" = OrderedDict()
    for r in records:
        k = KANDAS.index(r["kanda"]) + 1
        sargas.setdefault((k, int(r["sarga"])), []).append(r)

    index = [{"kanda": i + 1, "name": name, "sargas": []} for i, name in enumerate(KANDAS)]
    for (k, s), rows in sorted(sargas.items()):
        rows.sort(key=lambda r: int(r["shloka"]))
        verses = []
        for r in rows:
            v = {
                "n": int(r["shloka"]),
                "text": clean_text(r["shloka_text"]),
                "roman": clean_text(r["transliteration"]),
                "words": clean_text(r["translation"]),
                "meaning": clean_text(r["explanation"]),
            }
            if r.get("comments"):
                v["note"] = clean_text(r["comments"])
            verses.append(v)
        write_json(out / "ramayana" / f"{k}" / f"{s}.json", verses)
        summary = next((v["note"] for v in verses if v.get("note")), "")
        index[k - 1]["sargas"].append(
            {"n": s, "verses": len(verses), "summary": summary[:240]}
        )
    write_json(out / "ramayana" / "index.json", index)
    return len(records)


def build_bible(raw: Path, out: Path, version: str, source: str, clean: bool) -> int:
    books = json.loads((raw / source).read_text(encoding="utf-8-sig"))
    if len(books) != len(BIBLE_BOOKS):
        raise SystemExit(f"{source}: expected 66 books, found {len(books)}")
    index = []
    total = 0
    for name, book in zip(BIBLE_BOOKS, books, strict=True):
        chapters = [[clean_web(v) if clean else clean_text(v) for v in ch] for ch in book["chapters"]]
        total += sum(len(c) for c in chapters)
        s = slug(name)
        write_json(out / "bible" / version / f"{s}.json", chapters)
        index.append({"id": s, "name": name, "chapters": len(chapters)})
    write_json(out / "bible" / version / "index.json", index)
    return total


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    raw, out = Path(sys.argv[1]), Path(sys.argv[2])
    print("ramayana shlokas:", build_ramayana(raw, out))
    print("kjv verses:", build_bible(raw, out, "kjv", "en_kjv.json", clean=False))
    print("web verses:", build_bible(raw, out, "web", "en_web.json", clean=True))


if __name__ == "__main__":
    main()

import argparse
import json
import re
import tempfile
import zipfile
from collections import Counter
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
INVENTORY = ROOT / "data" / "resumes.json"
DESTINATION = ROOT / "assets" / "resumes"
PHONE = re.compile(r"(?<!\w)(?:\+?91[\s().-]*)?[6-9]\d{4}[\s.-]?\d{5}(?!\w)")


def links(document):
    return Counter(
        (page_number, link["kind"], link.get("uri", ""), link.get("page"))
        for page_number, page in enumerate(document)
        for link in page.get_links()
        if not PHONE.search(link.get("uri", ""))
    )


def sanitize(source, filename):
    document = pymupdf.open(stream=source, filetype="pdf")
    before_links = links(document)
    redactions = 0

    for page in document:
        matches = list(PHONE.finditer(page.get_text()))
        if len(matches) != 1:
            raise ValueError(f"{filename}: expected one phone number per resume; found {len(matches)}.")
        for match in matches:
            rects = page.search_for(match.group())
            if not rects:
                raise ValueError(f"{filename}: phone text could not be located for irreversible redaction.")
            for rect in rects:
                page.add_redact_annot(rect, fill=(1, 1, 1), cross_out=False)
                redactions += 1

        for link in page.get_links():
            if PHONE.search(link.get("uri", "")):
                page.delete_link(link)
        page.apply_redactions(images=0, graphics=0, text=0)

    output = document.tobytes(garbage=4, deflate=True)
    document.close()
    verified = pymupdf.open(stream=output, filetype="pdf")
    text = "\n".join(page.get_text() for page in verified)
    if PHONE.search(text) or any(PHONE.search(link.get("uri", "")) for page in verified for link in page.get_links()):
        verified.close()
        raise ValueError(f"{filename}: phone-number text or link remains after redaction.")
    if not text.strip() or links(verified) != before_links:
        verified.close()
        raise ValueError(f"{filename}: text or non-phone hyperlinks changed unexpectedly.")
    verified.close()
    return output, redactions


def verify_public():
    inventory = json.loads(INVENTORY.read_text(encoding="utf-8"))
    for resume in inventory:
        path = ROOT / resume["path"]
        document = pymupdf.open(path)
        text = "\n".join(page.get_text() for page in document)
        links = [link for page in document for link in page.get_links()]
        uris = [link.get("uri", "") for link in links if link.get("uri")]
        if PHONE.search(text) or any(PHONE.search(uri) for uri in uris):
            raise ValueError(f"{resume['id']}: recoverable phone number remains in the public PDF.")
        if not text.strip() or len(links) != resume["linkCount"] or not uris:
            raise ValueError(f"{resume['id']}: selectable text or expected hyperlinks are missing.")
        if any(not uri.startswith(("https://", "mailto:")) for uri in uris):
            raise ValueError(f"{resume['id']}: unexpected or non-functional hyperlink target.")
        print(f"Verified {resume['id']}: {len(document)} page(s), {len(links)} working link annotations, no phone text.")
        document.close()


def main():
    parser = argparse.ArgumentParser(description="Import and irreversibly redact the approved resume library.")
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--replace", action="store_true", help="replace existing public PDFs after all six validate")
    parser.add_argument("--dry-run", action="store_true", help="validate/redact in memory without writing public copies")
    parser.add_argument("--verify-public", action="store_true", help="check current public PDFs for privacy, text, and links")
    args = parser.parse_args()
    inventory = json.loads(INVENTORY.read_text(encoding="utf-8"))
    if args.verify_public:
        verify_public()
        return
    if not args.archive:
        parser.error("--archive is required unless --verify-public is used")
    expected = [resume["sourceFilename"] for resume in inventory]
    with zipfile.ZipFile(args.archive) as archive:
        if sorted(archive.namelist()) != sorted(expected):
            raise ValueError("Archive contents must exactly match the six filenames in data/resumes.json.")
        sanitized = {}
        for resume in inventory:
            sanitized[resume["path"].split("/")[-1]], count = sanitize(
                archive.read(resume["sourceFilename"]), resume["sourceFilename"]
            )
            print(f"Validated {resume['id']}: irreversible phone redaction, {count} text region(s), links retained.")

    if args.dry_run:
        print("Dry run passed; no public files written.")
        return
    if DESTINATION.exists() and any(DESTINATION.iterdir()) and not args.replace:
        raise FileExistsError("Public resumes already exist; pass --replace after reviewing the new archive.")
    DESTINATION.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DESTINATION) as temp:
        staging = Path(temp)
        for filename, content in sanitized.items():
            (staging / filename).write_bytes(content)
        for filename in expected:
            path = DESTINATION / filename
            if path.exists() and not args.replace:
                raise FileExistsError(f"{path.name} exists; pass --replace to update it.")
        for filename in sanitized:
            (staging / filename).replace(DESTINATION / filename)
    print(f"Imported six redacted PDFs to {DESTINATION.relative_to(ROOT)}.")


if __name__ == "__main__":
    main()

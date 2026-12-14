from pathlib import Path

POEM = Path(__file__).resolve().parents[2] / "hello.md"


def _text():
    return POEM.read_text(encoding="utf-8")


def test_hello_md_exists_in_repo_root():
    assert POEM.is_file()


def test_hello_md_contains_poem():
    lines = [
        line for line in _text().splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
    assert len(lines) >= 4


def test_hello_md_is_about_a_donkey():
    assert "donkey" in _text().lower()

import csv
import io

BASE_COLUMNS = [
    "date",
    "tea",
    "kind",
    "method",
    "vessel",
    "rating",
    "notes",
    "flavor_tags",
    "water_temp_c",
]


def build_sessions_csv(sessions) -> str:
    """One row per brew; infusion columns = the highest infusion count among the brews."""
    sessions = list(sessions)
    width = max((len(s.infusions.all()) for s in sessions), default=0)
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\r\n")
    writer.writerow(BASE_COLUMNS + [f"infusion_{i}_seconds" for i in range(1, width + 1)])
    for s in sessions:
        seconds = [i.seconds for i in s.infusions.all()]
        writer.writerow(
            [
                s.brewed_at.isoformat(),
                s.tea.name,
                s.tea.kind,
                s.method,
                s.vessel,
                "" if s.rating is None else s.rating,
                s.notes,
                "; ".join(s.flavor_tags or []),
                s.water_temp_c,
            ]
            + seconds
            + [""] * (width - len(seconds))
        )
    return out.getvalue()

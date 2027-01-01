#!/usr/bin/env python3
"""Prepare reproducible statewide PUR category time series from DPR's report ZIP.
Usage: python scripts/prepare-pur-categories.py path/to/official.zip --edition 2024
Only DPR's published Total rows are used. Reconcile them against the report's
one- and ten-year comparison tables; never infer category acreage from raw PUR.
"""
import argparse
import csv
from decimal import Decimal
import hashlib
import io
import json
from pathlib import Path
import zipfile

CATEGORIES = [
    ("biopesticides", "Biopesticides", "BIOPESTICIDES"),
    ("oils", "Oils", "OILS"),
    ("carcinogens", "Carcinogens", "CARCINOGENS"),
    ("cholinesterase_inhibitors", "Cholinesterase inhibitors", "CHOLINESTERASE INHIBITORS"),
    ("fumigants", "Fumigants", "FUMIGANTS"),
    ("groundwater_contaminants", "Groundwater contaminants", "GROUND WATER CONTAMINANTS"),
    ("reproductive_toxins", "Reproductive toxins", "REPRODUCTIVE TOXINS"),
    ("toxic_air_contaminants", "Toxic air contaminants", "TOXIC AIR CONTAMINANTS"),
]
SOURCE = "https://files.cdpr.ca.gov/pub/outgoing/pur/data/"
def generate(archive, edition, out):
    years = [str(y) for y in range(edition-9, edition+1)]
    records = {}
    members = {}
    with zipfile.ZipFile(archive) as z:
        def read_member(suffix):
            names = [n for n in z.namelist() if n.lower().endswith("/"+suffix.lower())]
            if len(names) != 1:
                raise ValueError(f"Expected one {suffix}, found {len(names)}")
            data = z.read(names[0])
            members[names[0]] = hashlib.sha256(data).hexdigest()
            return [r for r in csv.reader(io.StringIO(data.decode("utf-8-sig")), delimiter="\t") if any(r)]
        for metric, suffix, table in [
            ("pounds", "pounds_applied", "table1_10yr_1yr_changes_by_category_lbs.txt"),
            ("acres", "acres_treated", "table2_10yr_1yr_changes_by_category_acres.txt"),
        ]:
            summary_rows = read_member(table)
            summary = {r[0]: list(map(Decimal,r[1:])) for r in summary_rows[1:]}
            for key, label, official in CATEGORIES:
                rows = read_member(f"pesticide_category_lists/{key}_{suffix}.txt")
                if rows[0][1:] != years:
                    raise ValueError(f"Year columns changed: {key}/{metric}")
                total = [r for r in rows[1:] if r[0].strip().lower() == "total"]
                if len(total) != 1 or len(total[0]) != len(years)+1:
                    raise ValueError(f"Missing/ambiguous total for {key}/{metric}")
                values = list(map(Decimal,total[0][1:]))
                if not all(v.is_finite() and v >= 0 for v in values):
                    raise ValueError(f"Invalid value {key}/{metric}")
                expected = summary[official]
                for i, start in [(0, values[0]), (2,values[-2])]:
                    delta = values[-1]-start
                    pct = delta/start * 100
                    if abs(delta-expected[i]) > Decimal("0.01") or abs(pct-expected[i+1]) > Decimal("0.0001"):
                        raise ValueError(f"Published comparison mismatch {key}/{metric}/{i}: {delta}, {pct} vs {expected[i:i+2]}")
                for y, value in zip(years, values):
                    records.setdefault((key,y), {"category":key,"year":y})[metric] = format(value,"f")
    out.mkdir(parents=True,exist_ok=True)
    with (out/"category-totals.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=["category","year","pounds","acres"],lineterminator="\n")
        w.writeheader();w.writerows(records[(key,y)] for key,_,_ in CATEGORIES for y in years)
    metadata = {"edition":edition,"years":list(map(int,years)),
                "source":SOURCE+f"{edition}_pur_report_textfiles.zip",
                "summaryPage":f"https://www.cdpr.ca.gov/pesticide-use-in-california/pesticide-use-reporting/pesticide-use-reporting-{edition}-summary-data/",
                "archiveSha256":hashlib.sha256(archive.read_bytes()).hexdigest(),
                "sourceMembers":members,
                "categories":[{"id":key,"label":label} for key,label,_ in CATEGORIES],
                "validation":"All 32 one-/ten-year changes and percentages reproduced within 0.01 units and 0.0001 percentage points."}
    (out/"category-totals.json").write_text(json.dumps(metadata,indent=2)+"\n",encoding="utf-8")
    print(f"Validated {len(records)} category-year rows against both official comparison tables.")
if __name__ == "__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("--edition",type=int,required=True);p.add_argument("--out",type=Path,default=Path(__file__).resolve().parents[1]/"data/pesticides")
    a=p.parse_args();generate(a.archive,a.edition,a.out)

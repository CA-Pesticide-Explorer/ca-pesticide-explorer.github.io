#!/usr/bin/env python3
"""Build ingredient-level time series from the official retrospective report text ZIP.

Usage: python scripts/prepare-pur-drivers.py official.zip --edition 2024
Published zeros are retained; blanks/N/A remain absent, never imputed.
Pounds reconcile to official Total; acreage is intentionally nonadditive.
"""
import argparse, csv, hashlib, io, json, zipfile
from decimal import Decimal
from pathlib import Path

CATEGORIES = ["biopesticides", "oils", "carcinogens", "cholinesterase_inhibitors", "fumigants",
              "groundwater_contaminants", "reproductive_toxins", "toxic_air_contaminants"]
METRICS = {"pounds":"pounds_applied","acres":"acres_treated"}
SOURCE = "https://files.cdpr.ca.gov/pub/outgoing/pur/data/"
def decimal(v):
    if v.strip().lower() in ("","none","n/a","na"):
        return None
    x=Decimal(v)
    if not x.is_finite() or x<0: raise ValueError(f"Invalid use quantity: {v}")
    return x

def generate(archive, edition, out):
    years = [str(y) for y in range(edition-9, edition+1)]
    checks, members, records, counts = {}, {}, {}, {}
    with zipfile.ZipFile(archive) as z:
        for category in CATEGORIES:
            checks[category] = {}
            ingredient_lists = {}
            for metric, suffix in METRICS.items():
                files=[n for n in z.namelist() if n.lower().endswith(f"/pesticide_category_lists/{category}_{suffix}.txt")]
                if len(files)!=1: raise ValueError(f"Expected one category listing {category}/{metric}")
                raw=z.read(files[0]); members[files[0]]=hashlib.sha256(raw).hexdigest()
                rows=list(csv.reader(io.StringIO(raw.decode("utf-8-sig")),delimiter="\t"))
                if rows[0][1:]!=years: raise ValueError(f"Unexpected years {category}/{metric}")
                data={}; totals=None
                for row in rows[1:]:
                    if not any(row): continue
                    if len(row)!=len(years)+1 or not row[0].strip(): raise ValueError(f"Invalid row {category}/{metric}: {row}")
                    name=row[0].strip()
                    values=list(map(decimal,row[1:]))
                    if name.lower()=="total":
                        if totals is not None or None in values: raise ValueError(f"Invalid published total {category}/{metric}")
                        totals=values
                        continue
                    if name in data: raise ValueError(f"Duplicate ingredient {category}/{metric}: {name}")
                    data[name]=values
                    for year, value in zip(years, values):
                        rec=records.setdefault((category,name,year),{"category":category,"ingredient":name,"year":year,"pounds":"","acres":""})
                        rec[metric]="" if value is None else format(value,"f")
                if totals is None: raise ValueError(f"Missing published total {category}/{metric}")
                ingredient_lists[metric]=set(data)
                checks[category][metric]={}
                for i, y in enumerate(years):
                    known=[v[i] for v in data.values() if v[i] is not None]
                    sum_rows=sum(known,Decimal(0))
                    residual=totals[i]-sum_rows
                    if metric=="pounds" and not len(known)<len(data) and abs(residual)>Decimal("0.01"):
                        raise ValueError(f"Ingredient pounds do not reproduce published category total: {category}/{y}: {residual}")
                    checks[category][metric][y]={"officialTotal":str(totals[i]),"listedRowSum":str(sum_rows),
                        "difference":str(residual),"missing":len(data)-len(known)}
            if ingredient_lists["pounds"]!=ingredient_lists["acres"]:
                # Keep all labels and missing counterpart values; do not silently join or impute.
                print(f"NOTICE: {category} labels differ between pounds and acres tables.")
            counts[category]=len(set.union(*ingredient_lists.values()))
    out.mkdir(parents=True,exist_ok=True)
    with (out/"category-drivers.csv").open("w", newline="", encoding="utf-8") as f:
        writer=csv.DictWriter(f,fieldnames=["category","ingredient","year","pounds","acres"],lineterminator="\n")
        writer.writeheader(); writer.writerows(records[k] for k in sorted(records))
    meta={"edition":edition,"years":list(map(int,years)),"source":SOURCE+f"{edition}_pur_report_textfiles.zip",
          "archiveSha256":hashlib.sha256(archive.read_bytes()).hexdigest(),"sourceMembers":members,
          "ingredientCount":counts,"reconciliation":checks,
          "notes":"Pounds reconcile within 0.01 units where all listed rows are numeric. Ingredient-specific cumulative acres are not additive across a category and can count the same applications more than once. Differences between published Total and sum of listed acres are retained without adjustment; no causal attribution. Published zeros are explicit; blanks/N/A remain null."}
    (out/"category-drivers.json").write_text(json.dumps(meta,indent=2)+"\n",encoding="utf-8")
    print(f"Generated {len(records)} ingredient-year rows; {sum(counts.values())} category-ingredient combinations.")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("archive",type=Path);p.add_argument("--edition",type=int,required=True)
    p.add_argument("--out",type=Path,default=Path(__file__).resolve().parents[1]/"data/pesticides")
    a=p.parse_args(); generate(a.archive,a.edition,a.out)

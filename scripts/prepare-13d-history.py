"""Summarize public annual PUR archives for historical statewide 1,3-D pounds.

Input downloads: https://files.cdpr.ca.gov/pub/outgoing/pur_archives/purYYYY.zip
Usage: python scripts/prepare-13d-history.py /path/to/downloaded/archives
Only years 2014–2023 are used because the quarterly workbook starts in 2024.
Pounds are the published LBS_CHM_USED for chemical code 573, grouped by
application-date month. No application IDs or individual records are exported.
Requires pandas. Do not use ATP or infer FFM from this historical series.
"""
import argparse, csv, hashlib, io, json, re, zipfile
from pathlib import Path
from decimal import Decimal
from collections import defaultdict
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://files.cdpr.ca.gov/pub/outgoing/pur_archives/'
YEARS = range(2014,2024)
SIZES = {2014:148422599,2015:165817899,2016:170471372,2017:165269190,2018:175285868,2019:184367051,2020:187975823,2021:171042565,2022:162466236,2023:259617346}
FIELDS = ('use_no','chem_code','lbs_chm_used','applic_dt','county_cd','record_id')
def aggregate(archive, year):
    totals = defaultdict(lambda:[Decimal(0),0])
    metadata = {'year':year,'source':BASE+archive.name,'bytes':archive.stat().st_size,
                'sha256':hashlib.file_digest(archive.open('rb'),'sha256').hexdigest(),
                'county_files':0,'records':0,'missing_pounds':0,'negative_pounds':0,'undated_records':0,'undated_pounds_ai':'0','record_ids':{}}
    if metadata['bytes'] != SIZES[year]: raise ValueError(f'{year}: unexpected archive bytes')
    use_counts=defaultdict(int); exact_rows=set(); exact_duplicates=0
    undated=Decimal(0); undated_missing=0; all_pounds=Decimal(0); dated_records=defaultdict(int)
    with zipfile.ZipFile(archive) as z:
        names = [n for n in z.namelist() if re.search(r'(?:^|[/\\])udc(?:\d{2}|\d{4})_(\d{1,2})\.(?:txt|csv)$',n,re.I)]
        if not names: raise ValueError(f'{year}: no county files')
        codes = set()
        for n in names:
            code = int(re.search(r'_(\d{1,2})\.(?:txt|csv)$',n,re.I).group(1))
            if code in codes: raise ValueError(f'{year}: duplicate county file {code}')
            codes.add(code)
            with z.open(n) as f:
                first=next(csv.reader(io.StringIO(f.readline().decode('utf-8-sig',errors='replace'))))
            names_map={v.strip().lower():v for v in first}
            if not all(field in names_map for field in FIELDS):
                raise ValueError(f'{year}: {n} missing fields {names_map}')
            rename={names_map[k]:k for k in FIELDS}
            with z.open(n) as f:
                for d in pd.read_csv(f,encoding='utf-8',encoding_errors='replace',usecols=list(rename),
                                     dtype=str,keep_default_na=False,chunksize=200000):
                    d=d.rename(columns=rename)
                    d=d.loc[d.chem_code.str.strip().eq('573'),list(FIELDS)].copy()
                    if d.empty: continue
                    # Historical archive includes the date recorded for reported use.
                    dates=pd.to_datetime(d.applic_dt.str.strip(),format='mixed',errors='coerce')
                    if not dates.dropna().dt.year.eq(year).all():
                        raise ValueError(f'{year}/{code}: dated records outside archive year for 573')
                    if (dates.isna() & d.applic_dt.str.strip().ne('')).any():
                        raise ValueError(f'{year}/{code}: malformed nonblank date for 573')
                    if not pd.to_numeric(d.county_cd,errors='coerce').eq(code).all():
                        raise ValueError(f'{year}/{code}: wrong county identifiers')
                    for use,county,day,pounds,rec in d[['use_no','county_cd','applic_dt','lbs_chm_used','record_id']].itertuples(index=False,name=None):
                        if not use.strip(): raise ValueError(f'{year}/{code}: 573 row missing use_no')
                        use_counts[use]+=1
                        duplicate_key=(use,county,day,pounds,rec)
                        if duplicate_key in exact_rows: exact_duplicates+=1
                        exact_rows.add(duplicate_key)
                    for month,pounds,record_id in zip(dates.dt.month,d.lbs_chm_used.str.strip(),d.record_id):
                        metadata['records']+=1
                        metadata['record_ids'][record_id]=metadata['record_ids'].get(record_id,0)+1
                        has_date=pd.notna(month)
                        if not has_date: metadata['undated_records']+=1
                        else: dated_records[int(month)]+=1
                        if not pounds:
                            metadata['missing_pounds']+=1
                            if not has_date: undated_missing+=1
                            continue
                        v=Decimal(pounds)
                        if not v.is_finite(): raise ValueError('Nonfinite pounds')
                        if v<0: metadata['negative_pounds']+=1
                        all_pounds+=v
                        if has_date:
                            pair=totals[int(month)]
                            pair[0]+=v;pair[1]+=1
                        else: undated+=v
        metadata['county_files']=len(codes)
    metadata['distinct_use_no']=len(use_counts)
    metadata['repeated_use_no_rows']=sum(v-1 for v in use_counts.values() if v>1)
    metadata['duplicate_selected_fields']=exact_duplicates
    if metadata['repeated_use_no_rows'] or exact_duplicates:
        raise ValueError(f'{year}: repeated use_no or duplicate selected records: {metadata["repeated_use_no_rows"]}/{exact_duplicates}')
    metadata['undated_pounds_ai']=str(undated)
    metadata['undated_missing_pounds']=undated_missing
    metadata['annual_pounds_ai']=str(all_pounds)
    metadata['dated_pounds_ai']=str(sum(x[0] for x in totals.values()))
    metadata['annual_valid_pounds_records']=metadata['records']-metadata['missing_pounds']
    rows=[]
    for month in range(1,13):
        v,n=totals[month]
        missing=dated_records[month]-n
        # If no dated rows, a complete archive with no undated rows establishes
        # zero reported pounds. Otherwise the month's amount is unknown.
        value=str(v) if n or (dated_records[month]==0 and metadata['undated_records']==0) else ''
        rows.append((year,month,value,n,missing,str(undated),metadata['undated_records']))
    assert sum(Decimal(r[2] or '0') for r in rows)+undated==all_pounds
    print(f'{year}: {metadata["records"]} rows, {all_pounds} all pounds, {metadata["missing_pounds"]} missing pounds, {metadata["undated_records"]} undated / {undated} unassigned pounds',flush=True)
    return metadata,rows

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives',type=Path)
    parser.add_argument('--annual-report',type=Path,help='Official 2024 report text ZIP for independent retrospective comparison')
    parser.add_argument('--year',type=int,choices=YEARS,help='Process one year into a cached JSON for staged runs')
    args=parser.parse_args()
    if args.year:
        metadata,rows=aggregate(args.archives/f'pur{args.year}.zip',args.year)
        (args.archives/f'13d-{args.year}.json').write_text(json.dumps({'metadata':metadata,'rows':rows})+'\n')
        return
    audits=[];rows=[]
    for year in YEARS:
        cached=args.archives/f'13d-{year}.json'
        archive=args.archives/f'pur{year}.zip'
        if cached.exists():
            obj=json.loads(cached.read_text())
            if obj['metadata']['sha256']!=hashlib.file_digest(archive.open('rb'),'sha256').hexdigest():
                raise ValueError(f'Stale cache for {year}')
            metadata,years_rows=obj['metadata'],obj['rows']
        else: metadata,years_rows=aggregate(archive,year)
        audits.append(metadata);rows+=years_rows
    if not args.annual_report:
        parser.error('--annual-report is required when assembling all years')
    with zipfile.ZipFile(args.annual_report) as z:
        file=next(n for n in z.namelist() if n.endswith('/fumigants_pounds_applied.txt'))
        raw=z.read(file)
    table=list(csv.reader(io.StringIO(raw.decode('utf-8-sig')),delimiter='\t'))
    annual=dict(zip(map(int,table[0][1:]),map(Decimal,next(r[1:] for r in table[1:] if r[0]=='1,3-DICHLOROPROPENE'))))
    for a in audits:
        published=annual.get(a['year'])
        if published is not None:
            difference=Decimal(a['annual_pounds_ai'])-published
            a['retrospective_2024_report_pounds_ai']=str(published)
            a['archive_minus_retrospective_report_pounds_ai']=str(difference)
            a['archive_minus_retrospective_report_pct']=float(difference/published*100)
        if 'distinct_use_no' not in a:
            raise ValueError(f'{a["year"]}: missing duplicate audit; rerun year')
    out=ROOT/'data/fumigation'
    with (out/'historical-statewide-monthly.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['year','month','pounds_ai','valid_pounds_records','missing_pounds_records','undated_pounds_ai','undated_records'])
        w.writerows(rows)
    (out/'historical-statewide-source.json').write_text(json.dumps({'coverage_start':2014,'coverage_end':2023,'scope':'Statewide, chemical code 573, sums of known physical pounds grouped by application-date month; blank application dates are kept as unassigned annual totals; no ATP or filters; used only in historical monthly maximum when all geography/crop/FFM filters are open.','annual_comparison':{'source':'https://files.cdpr.ca.gov/pub/outgoing/pur/data/2024_pur_report_textfiles.zip','source_sha256':hashlib.file_digest(args.annual_report.open('rb'),'sha256').hexdigest(),'member':file,'member_sha256':hashlib.sha256(raw).hexdigest(),'note':'Retrospective annual totals are not substituted into monthly values. Differences are retained; release/aggregation bases may differ.'},'archives':audits},indent=2)+'\n')
if __name__=='__main__':main()

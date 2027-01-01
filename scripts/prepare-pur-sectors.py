#!/usr/bin/env python3
"""Extract the published DPR ten-year general use category series from its annual-report ZIP."""
import argparse
import csv
from decimal import Decimal
import hashlib
import io
import json
from pathlib import Path
import zipfile

SECTORS = [
    ('production_agriculture', 'Production agriculture', '#276e65', 'Production_Agriculture_Pounds_Applied'),
    ('post_harvest', 'Post-harvest treatment', '#c28655', 'Post_Harvest_Treatment_Pounds_Applied'),
    ('structural', 'Structural pest control', '#77649c', 'Structural_Pest_Control_Pounds_Applied'),
    ('landscape', 'Landscape maintenance', '#729c83', 'Landscape_Maintenance_Pounds_Applied'),
    ('rights_of_way', 'Rights of way', '#6086a8', 'Rights_of_Way_Pounds_Applied'),
    ('lumber', 'Treated lumber', '#a27c5b', 'Treated_Lumber_Pounds_Applied'),
    ('industrial_water', 'Industrial water', '#4e9aac', 'Industrial_Water_Pounds_Applied'),
    ('other', 'All other uses', '#848b95', 'All_Other_Pounds_Applied'),
]

def generate(archive, edition, out):
    years=list(range(edition-9,edition+1))
    hashes={}
    with zipfile.ZipFile(archive) as z:
        def table(suffix):
            matches=[n for n in z.namelist() if n.lower().endswith('/'+suffix.lower())]
            if len(matches)!=1: raise ValueError(f'Expected exactly one {suffix}; found {len(matches)}')
            raw=z.read(matches[0]); hashes[matches[0]]=hashlib.sha256(raw).hexdigest()
            return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig')),delimiter='\t'))
        source=table('table16_general_use_categories.txt')
        county=table('table15_county_rank.txt')
    if sorted(int(r['Year']) for r in source)!=years:
        raise ValueError('Sector source does not contain exactly ten consecutive complete years')
    values=[]
    for row in sorted(source,key=lambda r:int(r['Year'])):
        data={'year':int(row['Year'])}
        for key,_,_,field in SECTORS:
            data[key]=Decimal(row[field])
        data['total']=Decimal(row['Total_Pounds_Applied'])
        if any(not v.is_finite() or v<0 for key,v in data.items() if key!='year'):
            raise ValueError('Invalid sector totals')
        if abs(sum(data[k] for k,*_ in SECTORS)-data['total'])>Decimal('0.01'):
            raise ValueError(f"Sector sum mismatch for {data['year']}")
        values.append(data)
    if len(county)!=58 or len({r['County'] for r in county})!=58: raise ValueError('County source is not unique 58 rows')
    reconciliation={}
    for year in years[-2:]:
        total=sum(Decimal(r[f'Pounds_Applied_{year}']) for r in county)
        sector=next(r['total'] for r in values if r['year']==year)
        if abs(total-sector)>Decimal('0.01'): raise ValueError(f'County summary total does not reconcile for {year}')
        reconciliation[str(year)]={'countyTextSum':str(total),'sectorTotal':str(sector)}
    out.mkdir(parents=True,exist_ok=True)
    fields=['year',*[k for k,*_ in SECTORS],'total']
    with (out/'sector-totals.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=fields,lineterminator='\n');w.writeheader();w.writerows(values)
    metadata={'edition':edition,'years':years,'source':f'https://files.cdpr.ca.gov/pub/outgoing/pur/data/{edition}_pur_report_textfiles.zip','report':f'https://www.cdpr.ca.gov/pesticide-use-in-california/pesticide-use-reporting/pesticide-use-reporting-{edition}-summary-data/','archiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'sourceMembers':hashes,'sectors':[{'id':key,'label':label,'color':color} for key,label,color,_ in SECTORS],'reconciliation':reconciliation,'validation':'Eight general-use category totals sum to annual statewide total within 0.01 lb; latest two county text totals independently reconcile within 0.01 lb.'}
    if edition==2024:
        metadata['report']='https://www.cdpr.ca.gov/wp-content/uploads/2026/10/2024_pur_annual_report.pdf#page=23'
        metadata['note']='2024 report PDF Table 15 prints a 2023 total of 175,325,587 lb, but its 58 underlying county text rows sum to 176,325,587 lb, matching Table 16. This chart uses Table 16 and the verified text values; the PDF total is not substituted.'
    (out/'sector-totals.json').write_text(json.dumps(metadata,indent=2)+'\n',encoding='utf-8')
    print(f'Validated {len(values)} annual records, {len(values)*len(SECTORS)} sector totals and two county totals against DPR report tables.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--edition',type=int,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'data/pesticides');a=p.parse_args();generate(a.archive,a.edition,a.out)

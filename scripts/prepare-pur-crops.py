#!/usr/bin/env python3
"""Build compact public PUR crop/site explorer from annual report text archives.
Usage: python scripts/prepare-pur-crops.py path/to/archive-directory --edition 2024
Archive directory contains named YYYY.zip files downloaded from the public directory.
No raw application rows or lookup of withheld identities is used.
"""
import argparse, collections, csv, decimal, hashlib, io, json, math, pathlib, zipfile
D=decimal.Decimal
BASE='https://files.cdpr.ca.gov/pub/outgoing/pur/data/'
MISSING={'','NONE','N/A','NA','NULL','?'}
SHARDS=16

def url(year):
    if year<2023: return BASE+f'{year}_PUR_report_textfiles_all.zip'
    if year==2023: return BASE+'2023_pur_report_textfiles_all.zip'
    return BASE+f'{year}_pur_report_textfiles.zip'

def find_member(z,year,totals=False):
    if totals: suffixes=(f'pur{year}_subtotals_indexed_by_site.txt',f'{year}_pesticide_use_report_data_commodity_totals.txt')
    else: suffixes=(f'pur{year}_indexed_by_site.txt','indexed_by_commodity_then_chemical.txt')
    names=[n for n in z.namelist() if n.lower().endswith(suffixes) and 'county_summary' not in n.lower() and 'counties' not in n.lower()]
    assert len(names)==1,(year,totals,names)
    return names[0]

def rows(b):
    text=b.decode('utf-8-sig')
    delim='\t' if '\t' in text.splitlines()[0] else ','
    yield from csv.reader(io.StringIO(text),delimiter=delim)

def num(s):
    if s.strip().upper() in MISSING: return None
    n=D(s.strip().replace(',',''))
    assert n.is_finite() and n>=0, s
    return n

def label(s):
    # Trim only outer whitespace; preserve published chemical and commodity names.
    # Normalize case, but never join different spellings, abbreviations, crop types or aliases.
    return s.strip().upper()

def exact(x):
    return None if x is None else float(x)

def val_sum(vals):
    known=[v for v in vals if v is not None]
    return sum(known,D(0)) if known else None

def write(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=True,separators=(',',':'),allow_nan=False)+'\n',encoding='utf8')

def main():
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=pathlib.Path)
    p.add_argument('--edition',type=int,required=True)
    p.add_argument('--out',type=pathlib.Path,default=pathlib.Path('data/pesticides/crops'))
    args=p.parse_args()
    years=list(range(max(2016,args.edition-9),args.edition+1))
    data=collections.defaultdict(lambda:collections.defaultdict(lambda:collections.defaultdict(list)))
    sources=[]
    site_acres=collections.defaultdict(dict)
    for year in years:
        f=args.directory/f'{year}.zip'
        z=zipfile.ZipFile(f)
        member=find_member(z,year)
        totalmember=find_member(z,year,True)
        b=z.read(member); tb=z.read(totalmember)
        topfiles=[n for n in z.namelist() if n.lower().endswith('.txt') and ('top100' in n.lower() or 'top_100' in n.lower()) and ('sites' in n.lower() or 'commodities' in n.lower()) and 'acre' in n.lower()]
        assert len(topfiles)==1,(year,topfiles)
        topmember=topfiles[0]; topb=z.read(topmember)
        topreader=rows(topb); th=[v.upper() for v in next(topreader)]
        assert th[-1] in ('ACRES','ACRES_TREATED'),th
        for r in topreader:
            assert int(r[0])==year and len(r)==6,(year,r)
            site=label(r[1]); v=num(r[-1])
            assert year not in site_acres[site],(year,site)
            site_acres[site][year]=exact(v)

        reader=rows(b)
        hdr=[h.upper() for h in next(reader)]
        assert hdr==['YEAR','COMMODITY_OR_SITE','CHEMICAL','POUNDS_APPLIED','AGRICULTURAL_APPLICATIONS','AREA_TREATED','UNIT_TREATED'],hdr
        n=0; pounds=[]; acres=[]; missinglbs=missingac=0; raw_by_site=collections.defaultdict(lambda:D(0)); rowkeys=collections.Counter()
        for r in reader:
            assert len(r)==7 and int(r[0])==year,(year,r)
            site,chemical=label(r[1]),label(r[2])
            assert site and chemical,(year,r)
            v=num(r[3]); unit=r[6].strip().upper()
            assert unit in {'A','S','U','T','P','C','K'}|MISSING,(year,r)
            a=num(r[5]) if unit=='A' else None
            data[site][year][chemical].append((v,a,unit=='A'))
            n+=1; pounds.append(v)
            if unit=='A': acres.append(a); missingac+=a is None
            missinglbs+=v is None
            rowkeys[(site,chemical,unit)]+=1
            if v is not None: raw_by_site[site]+=v
        # Independently reconcile statewide pounds to the companion published commodity subtotals.
        totalreader=rows(tb); h=[k.upper() for k in next(totalreader)]
        assert h[:3]==['YEAR','COMMODITY_OR_SITE','POUNDS_APPLIED'],h
        ts=collections.defaultdict(lambda:D(0))
        for r in totalreader:
            assert int(r[0])==year
            v=num(r[2]); site=label(r[1])
            if v is not None:ts[site]+=v
        source_total=sum(ts.values(),D(0)); derived=val_sum(pounds); diff=derived-source_total
        # Earlier editions round indexed pounds; 2023 has a known UNKNOWN-site discrepancy.
        # No source data are overwritten. Assert a tight statewide reconciliation.
        tol=D(50) if year==2023 else D(10) if year in (2016,2017) else D(1)
        assert abs(diff)<=tol,(year,derived,source_total,diff)
        large=[]
        for site in sorted(ts.keys()|raw_by_site.keys()):
            d=raw_by_site.get(site,D(0))-ts.get(site,D(0))
            if abs(d)>D(10):large.append({'name':site,'difference':exact(d)})
        sources.append({'year':year,'url':url(year),'archiveSha256':hashlib.sha256(f.read_bytes()).hexdigest(),
                        'member':member,'memberSha256':hashlib.sha256(b).hexdigest(),'totalsMember':totalmember,
                        'totalsSha256':hashlib.sha256(tb).hexdigest(),'top100AcresMember':topmember,'top100AcresSha256':hashlib.sha256(topb).hexdigest(),'rows':n,'pounds':exact(derived),
                        'acres':exact(val_sum(acres)),'missingPoundRows':missinglbs,'missingAcreRows':missingac,
                        'sameLabelUnitRepeatedRows':sum(v-1 for v in rowkeys.values() if v>1),
                        'publishedCommodityPounds':exact(source_total),'differencePounds':exact(diff),
                        'siteLabelOrSubtotalDiscrepanciesOver10lb':large})
    shards=[{} for _ in range(SHARDS)]; sites=[]
    for site, ydata in sorted(data.items()):
        ch=sorted({name for annual in ydata.values() for name in annual})
        ids={name:i for i,name in enumerate(ch)}
        yi={}; totals={}
        for year,annual in sorted(ydata.items()):
            rec=[]; knownp=[]; knowna=[]; mp=ma=0
            for chemical,vs in sorted(annual.items()):
                v=val_sum([r[0] for r in vs]); a=val_sum([r[1] for r in vs if r[2]])
                pm=sum(r[0] is None for r in vs); am=sum(r[2] and r[1] is None for r in vs)
                rec.append([ids[chemical],exact(v),exact(a),pm,am])
                knownp.append(v); knowna.append(a); mp+=pm; ma+=am
            yi[str(year)]=rec
            totals[str(year)]=[exact(val_sum(knownp)),exact(val_sum(knowna)),mp,ma]
        idx=int(hashlib.sha256(site.encode()).hexdigest()[:4],16)%SHARDS
        shards[idx][site]={'ingredients':ch,'years':yi,'totals':totals,'commodityAcres':{str(y):v for y,v in sorted(site_acres[site].items())}}
        sites.append({'name':site,'shard':idx})
    args.out.mkdir(parents=True,exist_ok=True)
    for i,shard in enumerate(shards):write(args.out/f'shard-{i:02d}.json',shard)
    write(args.out/'index.json',{'edition':args.edition,'years':years,'sites':sites,'sources':sources,
        'directory':BASE,'summaryPage':f'https://www.cdpr.ca.gov/pesticide-use-in-california/pesticide-use-reporting/pesticide-use-reporting-{args.edition}-summary-data/',
        'definition':'Statewide annual report indexed-by-site and chemical rows; pounds sum known reports across all units. Ingredient acres sum only records explicitly reported with unit A. Crop-level acres use published top-100 commodities by acreage tables, not ingredient sums; unavailable totals are left blank. Missing amounts not imputed.',
        'shards':SHARDS})
    print(f'Validated {sum(s["rows"] for s in sources):,} published detail rows, {len(sites)} exact site labels, {len(years)} years, {SHARDS} shards')
    for s in sources: print(s['year'],s['rows'],s['differencePounds'])
if __name__=='__main__':main()

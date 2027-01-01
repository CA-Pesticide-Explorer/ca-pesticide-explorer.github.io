#!/usr/bin/env python3
"""Transcribe numerical values from DPR's final 2025 public reports; no new exposure calculations.
AMN pp. 14–18 Tables 3–8. Study 309 pp. 8–9, 11–12 Tables 2–3 and 5–6.
The original reports use rounded percentages (1% may be rounded from <1%). Retain as printed.
"""
from pathlib import Path
import json
OUT=Path(__file__).resolve().parents[1]/'data/air-monitoring/published-2025.json'
sites=['Oxnard','Santa Maria','Shafter','Watsonville']
# Each value is ppb:published percent, or the literal source category.
acute={
'1,3-dichloropropene':['0.235:1','0.661:1','0.910:2','0.654:1'],
'Captan':['0.018:12','Trace','0.004:3','ND'],
'Chloropicrin':['1.216:2','0.365:1','ND','0.651:1'],
'DDVP':['Trace','0.004:1','ND','Trace'],
'EPTC':['ND','ND','0.032:1','ND'],
'Malathion':['0.011:1','0.005:1','ND','Trace'],
'Methyl Bromide':['Trace','0.032:1','0.083:1','0.044:1'],
'MITC':['0.301:1','0.222:1','0.406:1','0.012:1'],
'Pendimethalin':['0.015:1','0.001:1','0.003:1','ND']}
sub={
'1,3-dichloropropene':['0.080:3','0.139:5','0.363:12','0.181:6'],
'Captan':['0.005:4','Trace','0.001:1','ND'],
'Chloropicrin':['0.254:73','0.113:32','ND','0.183:52'],
'DDVP':['Trace','0.003:1','ND','Trace'],
'EPTC':['ND','ND','0.010:1','ND'],
'Malathion':['0.006:1','0.002:1','ND','Trace'],
'Methyl Bromide':['Trace','0.022:1','0.057:1','0.025:1'],
'MITC':['0.108:11','0.095:9','0.143:14','0.006:1'],
'Pendimethalin':['0.009:1','0.001:1','0.002:1','ND']}
chronic={
'1,3-dichloropropene':['NA']*4,
'Captan':['0.001:3','Trace','0.001:1','ND'],
'Chloropicrin':['0.075:28','0.046:17','ND','0.050:19'],
'DDVP':['Trace','0.001:1','ND','Trace'],
'EPTC':['ND','ND','0.001:1','ND'],
'Malathion':['0.001:1','0.001:1','ND','Trace'],
'Methyl Bromide':['NA']*4,
'MITC':['0.018:18','0.012:12','0.021:21','0.002:2'],
'Pendimethalin':['0.001:1','0.001:1','0.001:1','ND']}
cancer={
'1,3-dichloropropene':['0.10:17','0.10:19','0.50:86','0.09:15'],
'Chlorothalonil':['0.0002:<1','0.0002:<1','0.0006:<1','0.00008:<1'],
'DDVP':['0.0002:1','0.0006:5','0.0001:1','0.0002:2']}
def cells(t,ss,extra=None):
    return [dict(chemical=c,site=s,ppb=v.split(':')[0] if ':' in v else None,percent=v.split(':')[1] if ':' in v else None,status='numeric' if ':' in v else v) for c,vs in sorted(t.items(),key=lambda a:a[0].casefold()) for s,v in zip(ss,vs)]
bench={k:cells(v,sites) for k,v in [('acute',acute),('subchronic',sub),('chronic',chronic),('cancer',cancer)]}
for k,vs in [('acute',['0.90:2','1.34:2']),('subchronic',['0.37:12','0.51:17']),('chronic',['NA','NA']),('lifetime',['0.29:52','0.95:170'])]:
    bench.setdefault(k,[]).extend(cells({'1,3-dichloropropene':vs},['Delhi','Parlier']))
# Study 309 Tables 5–6; exact published annual/chronic and cumulative means.
trend=[]
for site,annual,longterm in [
 ('Delhi',[.17,.25,.19,.30,.86,.35,.04,.11,None],[.18,.21,.21,.30,.41,.40,.35,.32,.29]),
 ('Parlier',[.78,3.71,.34,.64,1.95,.98,.10,.16,None],[.76,2.15,1.56,1.34,1.46,1.39,1.20,1.07,.95])]:
 for year,a,l in zip(range(2017,2026),annual,longterm):trend.append(dict(site=site,year=year,annual=a,longterm=l))
out={'year':2025,'sourceAMN':'https://www.cdpr.ca.gov/wp-content/uploads/2026/10/amn_report_results_2025.pdf','source309':'https://www.cdpr.ca.gov/wp-content/uploads/2026/10/monitoring_13-d_fresno_merced_counties_results_2025.pdf','sourceAMNSha256':'a6a73e49b56d01f53caf0266536b1ee3575ee6b3f9c9be5f4e9cd8c501764199','source309Sha256':'7d7eb85bc47215ee18f34db080ae151cb0d0df47ac29160194f8352caa2307ae','benchmarks':bench,'trend':trend,'targets':{'annual':2,'lifetime':.56}}
OUT.write_text(json.dumps(out,separators=(',',':'))+'\n')
print('Wrote',OUT, {k:len(v) for k,v in bench.items()},len(trend))

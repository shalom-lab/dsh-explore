"""One official catalog request. SurveyNum is the join key, never derive Phase from year."""
import json, subprocess, re, html, pathlib, sys
root=pathlib.Path('public/data')
index={str(s['SurveyNum']):s['SurveyId'] for s in json.load(open(root/'surveys.json'))['Data']}
page=open(sys.argv[1]).read() if len(sys.argv)>1 else subprocess.check_output(['curl','-fsSL','--max-time','70','https://www.dhsprogram.com/data/available-datasets.cfm']).decode(errors='replace')
def clean(t): return ' '.join(html.unescape(re.sub(r'<.*?>',' ',t)).split())
rows={}
for row in re.split(r'<tr\b',page,flags=re.I):
    m=re.search(r'survey-display-(\d+).cfm',row)
    if not m or m[1] not in index: continue
    cells=re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.S|re.I)
    if len(cells)<8: continue
    links=re.findall(r'href="(/data/dataset/[^"]+)"',row)
    vals=list(map(clean,cells))
    rows[index[m[1]]]=dict(phase=vals[2],recode=vals[3],access=dict(zip(['Survey','GPS','HIV/Other Biomarkers','SPA'],vals[4:8])),url='https://www.dhsprogram.com'+html.unescape(links[0]) if links else '')
if len(rows)<.8*len(index): raise ValueError('Incomplete catalog, check layout')
(root/'phases.json').write_text(json.dumps(rows,sort_keys=True))
print(len(rows),len(index),rows.get('BD2017DHS'),set(r['phase'] for r in rows.values()))

# Practice rows = everything public that is not locked, by text or by "same numbers and same answer" (so a translation can't leak either).
import json,re,random,pandas as pd,xml.etree.ElementTree as ET,sys
random.seed(5)
def num(s):
    try: return float(str(s).replace(',',''))
    except: return None
rows=[]
def add(src,q,a,st=0):
    if a is not None and a==a and abs(a)<1e12: rows.append({'q':q,'a':a,'src':src,'st':st})
d=pd.read_parquet('data/hawp_test.pq')
for q,a in zip(d['Problem'],d['answer']): add('hindi',q,num(a))
d=pd.read_parquet('data/hawp_dev.pq')
for q,a in zip(d['Problem'],d['answer']): add('hindi',q,num(a))
for x in json.load(open('data/SVAMP.json')): add('svamp',(x['Body'].strip()+' '+x['Question']).replace('  ',' '),num(x['Answer']))
for p in ET.parse('data/ASDiv.xml').getroot().iter('Problem'):
    m=re.match(r'^(-?[\d.]+)(?: \([^)]*\))?$',p.find('Answer').text.strip())
    if m: add('asdiv',p.find('Body').text+' '+p.find('Question').text,float(m[1]))
for l in map(json.loads,open('data/test.jsonl')): add('gsm',l['question'],num(l['answer'].split('####')[-1]),l['answer'].count('<<'))
for l in map(json.loads,open('more/gsm_train.jsonl')): add('gsm',l['question'],num(l['answer'].split('####')[-1]),l['answer'].count('<<'))
for x in json.load(open('more/mawps.json')): add('mawps',x['original_text'],num(x['ans']))
D=str.maketrans('०१२३४५६७८९','0123456789')
sig=lambda r:(tuple(sorted(float(x) for x in re.findall(r'\d+(?:\.\d+)?',re.sub(r'(?<=\d),(?=\d)','',r['q'].translate(D))) if float(x)!=1)),round(float(r['a']),2)) if isinstance(r['a'],(int,float)) else None
key=lambda q:re.sub(r'\W+','',q.lower())
def block(name):
    s=json.load(open(name)); T=set(); G=set()
    for k in s:
        for r in s[k]:
            T.add(key(r['q'])); g=sig(r)
            if g and len(g[0])>1: G.add(g)
    return T,G
LT,LG=block('locked.json'); DT,DG=block('dev.json')
seen=set(); train=[]; full=[]
for r in rows:
    k=key(r['q']); g=sig(r)
    if k in seen or k in LT or g in LG: continue
    seen.add(k); full.append(r)
    if k not in DT and g not in DG: train.append(r)
dev=json.load(open('dev.json')); devrows=[{'q':r['q'],'a':r['a'],'src':k} for k in('hindi','svamp','asdiv','gsm8k') for r in dev[k]]
for n,x in(('train',train),('full',full),('devrows',devrows)):
    random.shuffle(x) if n!='devrows' else 0; json.dump(x,open(n+'.json','w'),ensure_ascii=False); import collections; print(n,len(x),collections.Counter(r['src'] for r in x))

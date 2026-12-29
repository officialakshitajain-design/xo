"""Makes app/core/hinglish-words.js. Usage: python tools/hinglish_words.py DAKSHINA_FOLDER OUT
Needs: pip install wordfreq. Dakshina: https://github.com/google-research-datasets/dakshina (only hi/lexicons and hi/romanized)."""
import sys,re,collections,unicodedata
import wordfreq as wf
D,out=sys.argv[1:3]
nf=lambda t:unicodedata.normalize('NFC',t)
dev=re.compile(r'^[\u0901-\u0939\u093c-\u094d\u0958-\u095f]+$')
def buckets(items): # word -> zipf
    b=collections.defaultdict(list)
    for w,z in items: b[max(0,round((7.5-z)/.25))].append(w)
    return '\n'.join(' '.join(b[i]) for i in range(max(b)+1))
hi={}
for w in wf.top_n_list('hi',60000):
    w=nf(w)
    if dev.match(w) and not (len(w)<4 and w.endswith('्')): hi[w]=max(hi.get(w,0),wf.zipf_frequency(w,'hi'))
en={w:wf.zipf_frequency(w,'en') for w in wf.top_n_list('en',60000) if re.match(r'^[a-z]+$',w)}
en={w:z for w,z in en.items() if z>=3.15 or (len(w)>4 and z>=2.9) or (len(w)>6 and z>=2.4)}
# Spellings people really used. Only the development half: the test half stays unseen.
pairs=collections.Counter()
native=[l.strip() for l in open(f'{D}/hi/romanized/hi.romanized.rejoined.dev.native.txt',encoding='utf8')]
roman=[l.strip() for l in open(f'{D}/hi/romanized/hi.romanized.rejoined.dev.roman.txt',encoding='utf8')]
for a,b in zip(native,roman):
    a,b=a.split(),b.lower().split()
    if len(a)==len(b):
        for x,y in zip(a,b):
            x=nf(x.strip('.,!?।"\'()'));y=y.strip('.,!?"\'()')
            if dev.match(x) and re.match(r'^[a-z]+$',y): pairs[y,x]+=1
for l in open(f'{D}/hi/lexicons/hi.translit.sampled.train.tsv',encoding='utf8'):
    x,y,c=l.rstrip('\n').split('\t'); x=nf(x)
    if dev.match(x) and re.match(r'^[a-z]+$',y): pairs[y,x]+=int(c)*.3
tot=collections.Counter()
for (y,x),c in pairs.items(): tot[x]+=c
# English lists also hold Hindi that people typed in English letters, such as "humne". Those are not English.
typed=collections.defaultdict(float)
for (y,x),c in pairs.items():
    if c>=1: typed[y]=max(typed[y],hi.get(x,0))
en={w:z for w,z in en.items() if not (z<4 and typed.get(w,0)>z+1)}
extra=[]
for (y,x),c in pairs.items():
    if x in hi and c>=2 and c/tot[x]>=.12 and len(y)>1 and hi[x]>=3.6: extra.append((f'{y}={x}',hi[x]+max(-1,__import__('math').log10(c/tot[x]))))
stems='कर बता जा आ दे ले रख देख सुन बोल कह पूछ सोच समझ सीख सिखा लिख पढ़ पढ़ा खा खिला पी पिला बना बन बदल चल चला रुक रोक मिल मिला लग लगा हट हटा उठ उठा बैठ सो जाग दौड़ भाग खेल जीत हार खरीद बेच दिखा भेज डाल निकल निकाल खोल बंद जोड़ तोड़ काट पका उबाल मिला घुमा घूम पहुँच पहुंच लौट छोड़ पकड़ फेंक मार मान जान पहचान चाह रह हो सक पा शुरू बच बचा कमा खर्च बढ़ बढ़ा घट घटा धो पोंछ पहन उतार सजा छू हँस हंस रो गा नाच ढूंढ ढूँढ ले मंगा बुला बुझा जला भर गिर गिरा कूद उड़ तैर बांट बाँट सुना सुला जगा टूट फैल फैला चुन चुका समझा दबा खींच बजा थक छुपा चिपका मसल छान काटवा करवा बनवा'.split()
stems=[s for s in dict.fromkeys(nf(s) for s in stems)]
vz=[(s,max(hi.get(s+'ना',0),hi.get(s+'ने',0),hi.get(nf(s+'ता'),0),3.6)) for s in stems]
keep={w:z for w,z in hi.items() if z>=2.6 and len(w)>0}
js=lambda s:'`'+s+'`'
open(out,'w',encoding='utf8').write(f"""// Word lists for core/hinglish.js, made by tools/hinglish_words.py. Do not edit by hand.
// This file is under CC BY-SA 4.0. It is built from wordfreq by Robyn Speer (CC BY-SA 4.0) and the Dakshina dataset
// by Google Research (CC BY-SA 4.0). Changed: cut down, sorted from common to rare, one line for each step.
export const HINDI = {js(buckets(keep.items()))};
export const VERBS = {js(buckets(vz))};
export const EXTRA = {js(buckets(extra))};
export const ENGLISH = {js(buckets(en.items()))};
""")
print(len(keep),len(extra),len(en),len(vz))

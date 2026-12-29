# Practice stories made from patterns, in English and in Hindi typed in English letters. Every number is random, every answer is worked out.
import random,json,sys
R=random.Random(11); c=R.choice; ri=R.randint
EN=['Ram','Sita','John','Mary','Priya','Tom','Lisa','Arjun','Neha','Sam','Julia','Ben','Anita','David','Emma','Rohan','the farmer','the teacher','a shopkeeper','Mr. Khan','Olivia','Jake']
HI=['Ram','Sita','Ravi','Priya','Neha','Arjun','Rohan','Anita','Mohan','Geeta','Sonu','Pooja','Kisan','Dukandar','Amit','Meena','Rahul','Kavita','Vijay','Radha','Raju','Simran']
NE='apples books pencils marbles stickers cookies cards coins balloons oranges flowers eggs cupcakes stamps shells toys pens chairs plants bottles candies crayons mangoes photos tickets notebooks bananas shirts beads'.split()
NH=[('aam','m'),('seb','m'),('kitaben','f'),('pencil','f'),('goliyan','f'),('toffee','f'),('biscuit','m'),('sikke','m'),('gubbare','m'),('santre','m'),('phool','m'),('ande','m'),('cake','m'),('khilone','m'),('pen','m'),('kursiyan','f'),('paudhe','m'),('botal','f'),('copy','f'),('kele','m'),('laddu','m'),('patang','f'),('tikat','m'),('mithai','f'),('kapde','m'),('kanche','m'),('moti','m'),('photo','f')]
AH=['lal','neele','hare','peele','safed','kaale','bade','chhote']
AE=['red','blue','green','yellow','white','big','small','old','new']
BE=['boxes','bags','baskets','shelves','rows','packets','groups','tables','jars','trays','drawers','cartons']
BH=[('dabbe','dabbe','dibbe'),('thaile','thaile','thaile'),('tokri','tokriyon','tokri'),('packet','packeton','packet'),('line','lineon','line'),('almari','almariyon','almari'),('bag','bagon','bag'),('katar','kataron','katar')]
def small(lo=2,hi=20): return ri(lo,hi)
def big(): return ri(*c([(5,30),(10,99),(20,300),(100,2000)]))
def E(): return R.sample(EN,2)
def H(): return R.sample(HI,2)
Z=lambda:c(['zyada','jyada','adhik','zyaada'])
P=lambda:c(['ke paas','ke pas','k pas','ke paas'])
def G(n): # agreement for "how many"
    return c(['kitni','kitni','kitne']) if n[1]=='f' else c(['kitne','kitne','kitna'])
def th(n): return c(['thi','thin','thi']) if n[1]=='f' else c(['the','the','tha'])
def end(n): return c(['hain','hai','h','hain'])
LE=['gave {b} to a friend','gave {b} {n} to {o}','ate {b} of them','sold {b} {n}','lost {b} of them','used {b} {n}','threw away {b} {n}','sold {b} of them','{b} of them broke','donated {b} {n}','gave away {b}','took {b} {n} out']
GE=['bought {b} more','bought {b} {n}','got {b} more from {o}','found {b} more {n}','received {b} {n} from {o}','picked {b} more','collected {b} more {n}','was given {b} {n} by {o}','added {b} more {n}','won {b} {n}']
LH=['{b} {o} ko de {d}','{o} ko {b} {n} {d}','{b} kha {l}','{b} {n} bech {d}','{b} kho {d}','{b} {n} istemal kar {l}','{b} toot {g}','{b} dost ko {d}','{b} {n} baant {d}','{b} {n} kharch kar {d}']
GH=['{b} aur kharid {l}','{b} {n} aur kharide','{b} aur mile','{o} ne {b} {n} aur {d}','{b} {n} aur jode','{b} aur le {l}','{b} {n} kharide','{o} se {b} {n} aur mile','{b} aur ikattha kiye']
def fill(s,**k):
    f=k.pop('fem',False)
    k.update(d=c(['di','di','din']) if f else c(['diye','die','diye']), l=c(['li','lin']) if f else c(['liye','lie']), g='gayi' if f else 'gaye'); return s.format(**k)
def two(verbs,**k): return fill(c(verbs),**k)
J=lambda *p:' '.join(x for x in p if x)
def ne(o,s): # who does it (Hindi "ne" is wrong with mile/toot/o ne)
    return s if (' mile' in s or 'toot' in s or ' ne ' in s) else c(['usne ','fir usne ','phir usne ',o+' ne '])+s
def dis_e(p,q,n): 
    m=c([x for x in NE if x!=n]); return c([f'{q} has {big()} {m}.',f'{p} also has {big()} {m}.',f'There are {small()} {c(BE)} in the room.',f'{p} is {ri(6,60)} years old.',f'Each {n[:-1]} costs {small()} dollars.',f'It took {small()} hours.'])
def dis_h(p,q,n):
    m=c([x for x in NH if x!=n]); return c([f'{q} {P()} {big()} {m[0]} {end(m)}.',f'{p} {P()} {big()} {m[0]} bhi {th(m)}.',f'Ek {n[0]} ki kimat {small()} rupaye hai.',f'{p} ki umar {ri(6,60)} saal hai.',f'Isme {small()} ghante lage.'])
def with_dis(parts,d,p,q,n,rate=.3):
    if R.random()<rate: parts=parts[:]; parts.insert(ri(0,max(0,len(parts)-1)) if len(parts)>1 else 0,d(p,q,n))
    return ' '.join(parts)
def ask_now(n): return c([f'How many {n} are left?',f'How many {n} does he have now?',f'How many {n} are there now?',f'How many {n} remain?',f'How many does she have now?',f'Now how many {n} does she have?',f'How many {n} does he have left?'])
def ask_now_h(n,p,left=True):
    k=G(n); l=[f'ab {k} {n[0]} {end(n)}?',f'{p} {P()} ab {k} {n[0]} {end(n)}?',f'uske paas {k} {n[0]} {end(n)}?',f'ab uske paas {k} {end(n)}?',f'{p} {P()} ab {k} {n[0]} honge?',f'ab kul {k} {n[0]} {end(n)}?' if not left else f'{k} {n[0]} bache?']
    if left: l+= [f'{k} bache?',f'{k} {n[0]} baki {end(n)}?',f'uske paas {k} {n[0]} bach gaye?',f'ab {k} bache hain?',f'{k} {n[0]} bachenge?']
    return c(l)
out=[]
def put(q,a,k):
    if a<0 or a!=a: return
    out.append({'q':q[0].upper()+q[1:],'a':round(a,4),'src':'made','k':k})
def change():
    a=big(); steps=ri(1,2); x=a; en=R.random()<.45
    if en:
        p,o=E(); n=c(NE); s=[c([f'{p} had {a} {n}.',f'{p} has {a} {n}.',f'There were {a} {n} in the box.',f'{p} collected {a} {n}.'])]; neg=False
        for _ in range(steps):
            less=R.random()<.5; b=ri(1,max(1,x-1)) if less else big(); x+=-b if less else b; neg|=less
            s.append(c(['Then ','','Later ','After that '])+c(['he ','she ',p+' '])+two(LE if less else GE,b=b,n=n,o=o)+'.'); 
            if '{b}' : s[-1]=s[-1].replace('he '+str(b)+' of them broke',str(b)+' of them broke')
        q=ask_now(n) if neg else c([f'How many {n} does he have now?',f'How many {n} are there in all?',f'How many {n} does {p} have now?',f'How many {n} does she have altogether?']); put(with_dis(s+[q],dis_e,p,o,n,.25),x,'change')
    else:
        p,o=H(); n=c(NH); s=[c([f'{p} {P()} {a} {n[0]} {th(n)}',f'{p} {P()} {a} {n[0]} {end(n)}',f'ek dukan mein {a} {n[0]} {th(n)}',f'{p} ne {a} {n[0]} kharide'])]; less=False
        for _ in range(steps):
            less=R.random()<.55; b=ri(1,max(1,x-1)) if less else big(); x+=-b if less else b; s.append(ne(p,two(LH if less else GH,b=b,n=n[0],o=o,fem=n[1]=='f')))
        q=ask_now_h(n,p,less); j=c([', ','. ',', ',' aur ']); t=j.join(s)+c([', ','. ',' to ',', ab '])+q
        if R.random()<.2: t=dis_h(p,o,n)+' '+t
        put(t,x,'change')
def unknown():
    b=big(); k=big(); en=R.random()<.45; mode=c(['start-','start+','gain','loss'])
    if en:
        p,o=E(); n=c(NE)
        if mode=='start-': t=f'{p} had some {n}. '+c(['He ','She '])+two(LE,b=b,n=n,o=o).replace(f'{b} of them broke',f'lost {b} of them')+f'. Now '+c([f'there are {k} left.',f'{p} has {k} {n} left.',f'he has {k} {n}.'])+' '+c([f'How many {n} did {p} have at the start?',f'How many {n} did he have before?',f'How many {n} were there in the beginning?',f'How many {n} did she have to start with?',f'How many {n} did {p} have at first?']); a=b+k
        elif mode=='start+': t=f'{p} had some {n}. '+c(['He ','She '])+two(GE,b=b,n=n,o=o)+f'. Now he has {b+k} {n}. '+c([f'How many {n} did {p} have at the start?',f'How many {n} did he have before?',f'How many did she have initially?']); a=k
        elif mode=='gain': t=c([f'{p} had {b} {n}.',f'There were {b} {n} in the garden.'])+' '+c([f'{o} gave some more.',f'He bought some more.',f'She picked some more.'])+f' Now there are {b+k} {n}. '+c([f'How many {n} did {o} give?',f'How many did he buy?',f'How many {n} were added?']); a=k
        else: t=c([f'{p} had {b+k} {n}.',f'There were {b+k} {n} on the table.'])+' '+c(['Some were eaten.','He gave some away.','She sold some.','He lost some of them.'])+f' Now '+c([f'there are {k} left.',f'he has {k} {n}.',f'{k} are left.'])+' '+c([f'How many {n} did he lose?',f'How many {n} were sold?',f'How many did she give away?',f'How many {n} are gone?']); a=b
        put(with_dis([t],dis_e,p,o,n,.15),a,'unknown')
    else:
        p,o=H(); n=c(NH); f=n[1]=='f'; before=c([f'shuru mein uske paas {G(n)} {n[0]} {th(n)}?',f'pehle {G(n)} {n[0]} {th(n)}?',f'{p} {P()} pahle {G(n)} {n[0]} {th(n)}?',f'shuruaat mein {G(n)} {n[0]} {th(n)}?']); j=c([', ','. '])
        if mode=='start-': t=j.join([f'{p} {P()} kuch {n[0]} {th(n)}',ne(p,two(LH,b=b,n=n[0],o=o,fem=f)),c([f'ab {k} bache {end(n)}',f'ab uske paas {k} {n[0]} {end(n)}'])]); a=b+k; t+=j+before
        elif mode=='start+': t=j.join([f'{p} {P()} kuch {n[0]} {th(n)}',ne(p,two(GH,b=b,n=n[0],o=o,fem=f)),c([f'ab uske paas {b+k} {n[0]} {end(n)}',f'ab kul {b+k} {n[0]} ho gaye'])]); a=k; t+=j+before
        elif mode=='gain': t=j.join([f'{p} {P()} {b} {n[0]} {th(n)}',c([f'{o} ne use kuch aur {n[0]} diye',f'usne kuch {n[0]} aur kharide',f'use kuch {n[0]} aur mile']),f'ab uske paas {b+k} {n[0]} {end(n)}'])+j+c([f'usne {G(n)} {n[0]} kharide?',f'{o} ne {G(n)} {n[0]} diye?',f'use {G(n)} {n[0]} aur mile?']); a=k
        else: t=j.join([f'{p} {P()} {b+k} {n[0]} {th(n)}',c([f'usne kuch {n[0]} bech diye',f'usne kuch kha liye',f'usne kuch {n[0]} {o} ko diye',f'kuch kho gaye']),c([f'ab {k} bache {end(n)}',f'ab uske paas {k} {n[0]} {end(n)}'])])+j+c([f'usne {G(n)} {n[0]} beche?',f'usne {G(n)} khaye?',f'usne {G(n)} {n[0]} diye?',f'{G(n)} {n[0]} kho gaye?']); a=b
        put(t,a,'unknown')
def combine():
    a,b,d=big(),big(),big(); en=R.random()<.45; three=R.random()<.3; part=R.random()<.35
    if en:
        p,o=E(); n=c(NE); u,v,w=R.sample(AE,3)
        if part: t=c([f'{p} has {a+b} {n}. {a} of them are {u} and the rest are {v}. How many {v} {n} does {p} have?',f'There are {a+b} {n} in a shop. {a} are {u}. How many {n} are not {u}?',f'{p} and {o} have {a+b} {n} together. {p} has {a} {n}. How many {n} does {o} have?',f'There were {a+b} people at the show. {a} of them were children. How many adults were there?',f'{p} needs {a+b} {n} for a party. He has {a} {n}. How many more {n} does he need?',f'There are {a} boys and some girls in a school. The school has {a+b} students in total. How many girls are there in the school?']); x=b
        elif three: t=c([f'{p} has {a} {u} {n}, {b} {v} {n} and {d} {w} {n}. How many {n} does {p} have in all?',f'{p} read {a} pages on Monday, {b} pages on Tuesday and {d} pages on Wednesday. How many pages did he read in total?',f'{p} spent {a} dollars on food, {b} dollars on books and {d} dollars on clothes. How much did he spend altogether?']); x=a+b+d
        else: t=c([f'{p} has {a} {n} and {o} has {b} {n}. How many {n} do they have altogether?',f'{p} has {a} {u} {n} and {b} {v} {n}. How many {n} does he have in total?',f'There are {a} boys and {b} girls in a class. How many students are there in all?',f'{p} picked {a} {n} and {o} picked {b}. How many {n} were picked in all?',f'{p} walked {a} km yesterday and {b} km today. How far did he walk in total?',f'{p} spent {a} dollars on a bag and {b} dollars on shoes. How much money did he spend?']); x=a+b
        t=with_dis([t],dis_e,p,o,n,.15)
    else:
        p,o=H(); n=c(NH); u,v,w=R.sample(AH,3); k=G(n)
        if part: t=c([f'{p} {P()} {a+b} {n[0]} {end(n)}. unme se {a} {u} hain, baki {v} hain. {v} {n[0]} {k} hain?',f'ek dukan mein {a+b} {n[0]} hain, jinme se {a} {u} hain. {k} {n[0]} {u} nahi hain?',f'{p} aur {o} {P()} kul {a+b} {n[0]} hain. {p} {P()} {a} hain. {o} {P()} {k} {n[0]} hain?',f'school mein {a+b} bachche hain, unme se {a} ladke hain. {c(["kitni ladkiyan hain","ladkiyan kitni hain"])}?',f'{p} ko {a+b} {n[0]} chahiye. uske paas {a} hain. use aur {k} {n[0]} chahiye?',f'mela mein {a+b} log aaye, {a} mahilayen thi. purush kitne the?']); x=b
        elif three: t=c([f'{p} {P()} {a} {u}, {b} {v} aur {d} {w} {n[0]} hain. kul {k} {n[0]} hain?',f'{p} ne somvar ko {a} panne padhe, mangalvar ko {b} aur budhvar ko {d}. kul kitne panne padhe?',f'{p} ne khane par {a} rupaye, kitab par {b} rupaye aur kapde par {d} rupaye kharch kiye. kul kitna kharch hua?',f'doodh {a} ka, sabzi {b} ki aur fal {d} ke liye. total kitna kharcha hua?']); x=a+b+d
        else: t=c([f'{p} {P()} {a} {n[0]} hain aur {o} {P()} {b} {n[0]} hain. {c(["dono ke paas milakar","dono ke paas kul","kul milakar"])} {k} {n[0]} hain?',f'{p} {P()} {a} {u} aur {b} {v} {n[0]} hain. uske paas kul {k} {n[0]} hain?',f'class mein {a} ladke aur {b} ladkiyan hain. kul kitne bachche hain?',f'{p} kal {a} km chala aur aaj {b} km. kul kitna chala?',f'{p} ne {a} rupaye ka bag aur {b} rupaye ke joote kharide. kul kitne paise kharch hue?',f'subah {a} {n[0]} beche aur shaam ko {b}. poore din mein {k} beche?']); x=a+b
        if R.random()<.12: t=dis_h(p,o,n)+' '+t
    put(t,x,'combine')
def compare():
    b=big(); d=big(); a=b+d; en=R.random()<.45; m=c(['diff','diff','more','less','rmore','rless']); 
    if en:
        p,o=E(); n=c(NE)
        t,x={'diff':(c([f'{p} has {a} {n} and {o} has {b} {n}. How many more {n} does {p} have than {o}?',f'{o} has {b} {n}. {p} has {a} {n}. How many fewer {n} does {o} have than {p}?',f'{p} is {a} years old. {o} is {b} years old. How much older is {p} than {o}?',f'A rope is {a} cm long. A stick is {b} cm long. How much longer is the rope than the stick?',f'{p} earned {a} dollars. {o} earned {b} dollars. What is the difference between their earnings?',f'There are {a} {n} and {b} {c(BE)}. How many more {n} than {c(BE)} are there?']),d),
         'more':(c([f'{o} has {b} {n}. {p} has {d} more {n} than {o}. How many {n} does {p} have?',f'{p} has {d} more {n} than {o}. {o} has {b} {n}. How many {n} does {p} have?',f'The frog jumped {b} inches. The mouse jumped {d} inches farther than the frog. How far did the mouse jump?']),a),
         'less':(c([f'{p} has {a} {n}. {o} has {d} fewer {n} than {p}. How many {n} does {o} have?',f'{o} has {d} less {n} than {p}. {p} has {a} {n}. How many {n} does {o} have?',f'A bag costs {a} dollars. A book costs {d} dollars less than the bag. How much does the book cost?']),b),
         'rmore':(c([f'{p} has {a} {n}. {p} has {d} more {n} than {o}. How many {n} does {o} have?',f'{p} jumped {a} inches. {p} jumped {d} inches farther than {o}. How far did {o} jump?',f'{p} has {d} more {n} than {o}. {p} has {a} {n}. How many does {o} have?']),b),
         'rless':(c([f'{o} has {b} {n}. {o} has {d} fewer {n} than {p}. How many {n} does {p} have?',f'{o} has {d} less {n} than {p}. If {o} has {b} {n}, how many {n} does {p} have?']),a)}[m]
        t=with_dis([t],dis_e,p,o,n,.15)
    else:
        p,o=H(); n=c(NH); k=G(n)
        t,x={'diff':(c([f'{p} {P()} {a} {n[0]} hain aur {o} {P()} {b}. {p} {P()} {o} se {k} {Z()} {n[0]} hain?',f'{p} {P()} {a} {n[0]} hain, {o} {P()} {b} {n[0]} hain. {o} {P()} {p} se {k} kam {n[0]} hain?',f'{p} ki umar {a} saal hai aur {o} ki {b} saal. {p} {o} se kitna bada hai?',f'{o} ki tulna mein {p} {P()} {k} {Z()} {n[0]} hain, agar {p} {P()} {a} aur {o} {P()} {b} {n[0]} hain?',f'{p} ne {a} aur {o} ne {b} {n[0]} beche. {p} ne {k} {Z()} {n[0]} beche?',f'ek rassi {a} meter lambi hai, dusri {b} meter. pehli kitni {Z()} lambi hai?']),d),
         'more':(c([f'{o} {P()} {b} {n[0]} hain. {p} {P()} {o} se {d} {Z()} {n[0]} hain. {p} {P()} {k} {n[0]} hain?',f'{p} {P()} {o} se {d} {n[0]} {Z()} hain. {o} {P()} {b} hain, to {p} {P()} {k} hain?',f'{p} {o} se {d} saal bada hai. {o} {b} saal ka hai. {p} kitne saal ka hai?',f'{o} ki tulna mein {p} {P()} {d} {Z()} {n[0]} hain. agar {o} {P()} {b} {n[0]} hain, to {p} {P()} {k} {n[0]} hain?']),a),
         'less':(c([f'{p} {P()} {a} {n[0]} hain. {o} {P()} {p} se {d} kam {n[0]} hain. {o} {P()} {k} {n[0]} hain?',f'{o} {P()} {p} se {d} {n[0]} kam hain. {p} {P()} {a} hain, to {o} {P()} {k} hain?',f'{o} {p} se {d} saal chhota hai. {p} {a} saal ka hai. {o} ki umar kitni hai?']),b),
         'rmore':(c([f'{p} {P()} {a} {n[0]} hain, jo {o} se {d} {Z()} hain. {o} {P()} {k} {n[0]} hain?',f'{p} {o} se {d} saal bada hai. {p} {a} saal ka hai. {o} kitne saal ka hai?']),b),
         'rless':(c([f'{o} {P()} {b} {n[0]} hain, jo {p} se {d} kam hain. {p} {P()} {k} {n[0]} hain?',f'{o} {p} se {d} saal chhota hai. {o} {b} saal ka hai. {p} kitne saal ka hai?']),a)}[m]
    put(t,x,'compare '+m)
def times():
    k=ri(2,9); b=big(); en=R.random()<.45; up=R.random()<.65
    if en:
        p,o=E(); n=c(NE); kw=c([f'{k} times',f'{k} times'] if k>3 else [f'{k} times',{2:'twice',3:'three times'}[k]])
        t=(c([f'{o} has {b} {n}. {p} has {kw} as many {n} as {o}. How many {n} does {p} have?',f'{p} has {kw} as many {n} as {o}. {o} has {b}. How many does {p} have?',f'A book costs {b} dollars. A bag costs {kw} as much. How much does the bag cost?']),b*k) if up else (c([f'{p} has {b*k} {n}. {p} has {kw} as many {n} as {o}. How many {n} does {o} have?',f'{p} has {b*k} {n}, which is {kw} as many as {o} has. How many {n} does {o} have?']),b)
        if R.random()<.15: t=(f'{p} has {b*k} {n} and {o} has {b} {n}. How many times as many {n} does {p} have as {o}?',k)
    else:
        p,o=H(); n=c(NH); g=G(n); kw=c([f'{k} guna',f'{k} guna']+({2:['dugna','dugne','double'],3:['teen guna','tiguna']}.get(k,[])))
        t=(c([f'{o} {P()} {b} {n[0]} hain. {p} {P()} usse {kw} {n[0]} hain. {p} {P()} {g} {n[0]} hain?',f'{p} {P()} {o} se {kw} {Z()} {n[0]} hain. {o} {P()} {b} hain, to {p} {P()} {g} hain?',f'kitab {b} rupaye ki hai aur bag uska {kw} mehnga hai. bag kitne ka hai?']),b*k) if up else (c([f'{p} {P()} {b*k} {n[0]} hain, jo {o} se {kw} hain. {o} {P()} {g} {n[0]} hain?',f'{p} {P()} {b*k} {n[0]} hain. {p} {P()} {o} se {kw} {n[0]} hain. {o} {P()} {g} hain?']),b)
        if R.random()<.15: t=(f'{p} {P()} {b*k} {n[0]} hain aur {o} {P()} {b}. {p} {P()} {o} se kitne guna {n[0]} hain?',k)
    put(t[0],t[1],'times')
def groups():
    g=small(2,40); k=small(2,40); T=g*k; en=R.random()<.45; m=c(['total','each','count'])
    if en:
        p,o=E(); n=c(NE); B=c(BE); sB={'boxes':'box','shelves':'shelf'}.get(B,B[:-1])
        t,x={'total':(c([f'{p} has {g} {B} of {n}. Each {sB} has {k} {n}. How many {n} does he have in all?',f'There are {k} {n} in each {sB}. How many {n} are there in {g} {B}?',f'There are {g} {B} with {k} {n} in each. How many {n} are there altogether?',f'{p} reads {k} pages every day. How many pages will he read in {g} days?',f'If one {n[:-1]} costs {k} rupees, how much do {g} {n} cost?',f'{p} bought {g} {n} for {k} dollars each. How much did she pay?',f'{p} works {k} hours a day for {g} days. How many hours did he work?',f'A machine makes {k} {n} per minute. How many {n} does it make in {g} minutes?',f'{g} children each got {k} {n}. How many {n} were given out?']),T),
         'each':(c([f'{p} has {T} {n} and puts them equally in {g} {B}. How many {n} are in each {sB}?',f'{T} {n} are shared equally among {g} children. How many {n} does each child get?',f'{p} read {T} pages in {g} days. How many pages did he read per day?',f'{g} {n} cost {T} dollars. How much does one {n[:-1]} cost?',f'{p} earned {T} dollars in {g} days. How much did he earn each day?',f'If {g} {B} contain {T} {n} in total, how many {n} does each {sB} have?',f'{p} wants to split {T} {n} into {g} equal {B}. How many {n} will be in each?']),k),
         'count':(c([f'{p} has {T} {n}. Each {sB} holds {k} {n}. How many {B} does he need?',f'{p} puts {k} {n} in each {sB}. If he has {T} {n}, how many {B} can he fill?',f'{T} {n} are packed with {k} {n} in every {sB}. How many {B} are there?',f'One {n[:-1]} costs {k} dollars. How many {n} can {p} buy with {T} dollars?',f'{p} reads {k} pages a day. How many days will it take to read {T} pages?',f'{p} gave {k} {n} to each of his friends. If he gave {T} {n}, how many friends did he have?',f'Each necklace takes {k} beads. {p} has {T} beads. How many necklaces can she make?']),g)}[m]
        t=with_dis([t],dis_e,p,o,n,.12)
    else:
        p,o=H(); n=c(NH); B=c(BH); q=G(n); each=c(['har','har ek','pratyek','har'])
        t,x={'total':(c([f'{p} {P()} {g} {B[0]} hain. {each} {B[2]} mein {k} {n[0]} hain. kul {q} {n[0]} hain?',f'ek {B[2]} mein {k} {n[0]} hain, to {g} {B[1]} mein {q} {n[0]} honge?',f'{p} roz {k} panne padhta hai. {g} din mein kitne panne padhega?',f'ek {n[0]} {k} rupaye ka hai. {g} {n[0]} kitne ke honge?',f'ek {n[0]} ki kimat {k} rupaye hai, to {g} {n[0]} ki kimat kya hogi?',f'{p} ne {k} rupaye wale {g} {n[0]} kharide. kitne paise diye?',f'{p} rozana {k} ghante kaam karta hai. {g} din mein kitne ghante kaam karega?',f'{g} bachchon ko {k} {k} {n[0]} diye. kul {q} {n[0]} bante?' if False else f'{g} bachchon mein se {each} ko {k} {n[0]} mile. kul {q} {n[0]} bante?',f'{k} rupaye kilo aam hain, {g} kilo kitne ke aayenge?']),T),
         'each':(c([f'{T} {n[0]} {g} bachchon mein barabar baante. {each} bachche ko {q} {n[0]} mile?',f'{p} ne {T} {n[0]} {g} {B[1]} mein barabar rakhe. {each} {B[2]} mein {q} {n[0]} hain?',f'{g} {n[0]} {T} rupaye ke hain. ek {n[0]} kitne ka hai?',f'{p} ne {g} din mein {T} panne padhe. roz kitne panne padhe?',f'{T} rupaye {g} doston mein barabar baante, to {each} ko kitne rupaye milenge?',f'{g} kilo cheeni {T} rupaye ki hai to ek kilo kitne ki hui?',f'{T} rupaye ka bill {g} log barabar denge. ek ko kitna dena hoga?']),k),
         'count':(c([f'{p} {P()} {T} {n[0]} hain. {each} {B[2]} mein {k} {n[0]} aate hain. kitne {B[0]} chahiye?',f'ek {B[2]} mein {k} {n[0]} aate hain. {T} {n[0]} ke liye kitne {B[0]} lagenge?',f'ek {n[0]} {k} rupaye ka hai. {T} rupaye mein {q} {n[0]} aayenge?',f'{p} roz {k} panne padhta hai. {T} panne kitne din mein padhega?',f'{p} ne {each} dost ko {k} {n[0]} diye. kul {T} {n[0]} diye, to kitne dost the?',f'{p} har mahine {k} rupaye bachata hai. {T} rupaye bachane mein kitne mahine lagenge?']),g)}[m]
        if R.random()<.1: t=dis_h(p,o,n)+' '+t
    put(t,x,'groups '+m)
def steps():
    a,b,d,e=small(2,30),small(2,30),small(2,30),small(2,30); en=R.random()<.45; i=ri(0,11); 
    p,o=E() if en else H(); n=c(NE) if en else c(NH); k='' if en else G(n); B=c(BE) if en else c(BH); m=c([x for x in NE if x!=n]) if en else c([x for x in NH if x!=n]); u,v=R.sample(AE if en else AH,2)
    if en: L=[
      (f'{p} had {a*b+d} {n}. He gave {d} {n} to {o} and put the rest equally in {b} {B}. How many {n} are in each?',a),
      (f'{p} bought {a} {n} at {b} dollars each and a bag for {d} dollars. How much did he spend in total?',a*b+d),
      (f'{p} bought {a} {n} at {b} dollars each and {d} {m} at {e} dollars each. How much money did he spend?',a*b+d*e),
      (f'{p} had {a*b+d} dollars. He bought {a} {n} for {b} dollars each. How much money does he have left?',d),
      (f'{p} has {a} {u} {n} and {b} {v} {n}. Each {n[:-1]} costs {d} dollars. How much do all the {n} cost?',(a+b)*d),
      (f'{a*d} boys and {b*d} girls are going on a trip. Each van can carry {d} people. How many vans are needed?',a+b),
      (f'There are {a} {B} with {b} {n} in each. {min(d,a*b-1)} {n} are rotten. How many good {n} are there?',a*b-min(d,a*b-1)),
      (f'{p} has {a} {n}. {o} has {b} more {n} than {p}. How many {n} do they have altogether?',None),
      (f'{p} spends {a} hours on english and {b} hours on maths every day. If he studies for {d} days, how many hours does he spend on maths in all?',b*d),
      (f'{p} spends {a} hours on english and {b} hours on maths every day. If he studies for {d} days, how many hours does he spend on english and maths in all?',(a+b)*d),
      (f'{p} earns {a+b} dollars a day and spends {a} dollars a day. How much will he save in {d} days?',b*d),
      (f'{p} had {a+b+d} {n}. He gave {a} to {o} and lost {b}. How many {n} does he have now?',d)]
    else: L=[
      (f'{p} {P()} {a*b+d} {n[0]} {th(n)}. usne {d} {o} ko diye aur baki {b} {B[1]} mein barabar rakh diye. har {B[2]} mein {k} {n[0]} hain?',a),
      (f'{p} ne {b} rupaye wale {a} {n[0]} aur {d} rupaye ka ek bag kharida. kul kitna kharch hua?',a*b+d),
      (f'{p} ne {a} {n[0]} {b} rupaye ke hisab se aur {d} {m[0]} {e} rupaye ke hisab se kharide. kul kitne rupaye kharch hue?',a*b+d*e),
      (c([f'{p} {P()} {a*b+d} rupaye the. usne {b} rupaye wale {a} {n[0]} kharide. ab kitne rupaye bache?',f'maine {a} {n[0]} kharide, ek {n[0]} {b} rupaye ka tha. maine {a*b+d} rupaye diye to kitne wapas milenge?',f'mere paas {a*b+d} rupaye hain. ek {n[0]} {b} ka hai aur maine {a} {n[0]} liye, kitne paise bachenge?']),d),
      (f'{p} {P()} {a} {u} aur {b} {v} {n[0]} hain. ek {n[0]} ki kimat {d} rupaye hai. sab {n[0]} ki kimat kitni hai?',(a+b)*d),
      (f'{a*d} ladke aur {b*d} ladkiyan ghumne ja rahe hain. ek gaadi mein {d} log baith sakte hain. kitni gaadiyan chahiye?',a+b),
      (f'{a} {B[1]} mein {b} {b} {n[0]} hain, unme se {min(d,a*b-1)} kharab hain. kitne achhe {n[0]} hain?' if False else f'{a} {B[0]} hain, har {B[2]} mein {b} {n[0]} hain. unme se {min(d,a*b-1)} {n[0]} kharab nikle. kitne {n[0]} achhe hain?',a*b-min(d,a*b-1)),
      ('',None),
      (f'{p} roz {a} ghante hindi aur {b} ghante maths padhta hai. {d} din mein wo maths kitne ghante padhega?',b*d),
      (f'{p} roz {a} ghante hindi aur {b} ghante maths padhta hai. {d} din mein wo kul kitne ghante padhega?',(a+b)*d),
      (f'{p} roz {a+b} rupaye kamata hai aur {a} rupaye kharch karta hai. {d} din mein kitne rupaye bachayega?',b*d),
      (f'{p} {P()} {a+b+d} {n[0]} {th(n)}. usne {a} {o} ko diye aur {b} kho gaye. ab {k} {n[0]} bache?',d)]
    t,x=L[i]
    if x is None: return
    put(t,x,'steps')
def switch(): # one story, many questions: which numbers matter depends only on the question
    a,b,d,e=(ri(2,90) for _ in range(4)); p,o=E(); n,m=R.sample(NE,2)
    s=f'{p} had {a} {n} and {b} {m}. ' ; less=R.random()<.5; d=ri(1,max(1,min(a,b)-1)) if less else d
    v=c(['ate','sold','lost','gave away']) if less else c(['bought','found','received','baked']); w=c(['n','m']); N={'n':n,'m':m}[w]; val={'n':a,'m':b}; val[w]+=-d if less else d
    s+=f'Then he {v} {d}{"" if less else " more"} {N}. '
    Q=[(f'How many {n} does he have {"left" if less else "now"}?',val['n']),(f'How many {m} does he have {"left" if less else "now"}?',val['m']),(f'How many {n} and {m} did he have at the start?',a+b),(f'How many {n} and {m} does he have now?',val['n']+val['m']),(f'How many more {n} than {m} did he have at the start?',a-b)]
    t,x=c(Q); 
    if x!=x or x<0: return
    if x in (a,b): return
    put(s+t,x,'switch')
def switch2():
    k,a,b=ri(2,60),ri(2,60),ri(2,60); p,o=E(); n=c(NE); T=a+b
    s=c([f'A shop makes {k} dollars off each shirt sold. During Friday and Saturday it sold a total of {T} shirts. It sold {a} shirts on Friday. ',f'{p} sold {T} {n} in two days at {k} dollars each. He sold {a} on the first day. '])
    shirts='shirts' if 'shirts' in s else n
    t,x=c([(f'How many {shirts} were sold on the second day?',b),(f'How much money was made from the {shirts} sold on the second day?',b*k),(f'How much money was made on the first day?',a*k),(f'How much money was made in total?',T*k)]); put(s+t,x,'switch2')

def more():
    a,b,d=big(),big(),big(); g,k=small(2,60),small(2,30); T=g*k; p,o=E(); hp,ho=H(); n=c(NE); nh=c(NH); q=G(nh); B=c(BE); sB={'boxes':'box','shelves':'shelf'}.get(B,B[:-1]); hb=c(BH)
    x,y,z=[round(R.uniform(1,150),2) for _ in range(3)]
    L=[
     (f'{p} has a total of {T} {n}. Each {sB} contains {k} {n}. How many {B} does he have?',g),
     (f'Each {sB} contains {k} {n}. If {p} has a total of {T} {n}, how many {B} does he have?',g),
     (f'{p} has {g} {B}, each with the same number of {n}. If there are {T} {n} in total, how many {n} are in each {sB}?',k),
     (f'If {p} has {T} {n} in total and {g} {B} with an equal number of {n}, how many {n} does each {sB} have?',k),
     (f'The {n} are organized into {g} groups. If there are a total of {T} {n}, how big is each group?',k),
     (f'{p} earns {k} dollars every week. If he earned a total of {T} dollars, how many weeks did he work?',g),
     (f'{p} earns {k} dollars every week. How much money will he earn in {g} weeks?',T),
     (f'They pick {k} sacks per day. Each sack has {b} {n}. How many days will it take to pick {T} sacks?',g),
     (f'They pick {k} sacks per day. Each sack has {b} {n}. How many sacks will they have after {g} days?',T),
     (f'What is the difference between {a+b} and {b}?',a),
     (f'The number of steps is the difference between {a+b} and {b}. How many steps are there?',a),
     (f'{p} spent ${x} on a ball and ${y} on a toy. How much did {p} spend in all?',x+y),
     (f'{p} bought a shirt for ${x}, a pen for ${y} and a cap for ${z}. How much did he spend on everything?',x+y+z),
     (f'{p} had ${round(x+y,2)}. He spent ${x} on lunch. How much money does he have left?',y),
     (f'{p} has {a+b} {n}, of which {a} are {c(AE)}. How many are not?',b),
     (f'{a} {n} fell down but {b} were still on the tree. How many {n} were there at first?',a+b),
     (f'{p} sold {a} {n}. He still has {b} {n} left. How many {n} did he have before?',a+b),
     (f'{b} years ago {p} was {a} years old. How old is {p} now?',a+b),
     (f'{p} is {a} years old now. How old will he be in {b} years?',a+b),
     (f'{p} invited {a+b} people but {a} could not come. How many people came?',b),
     (f'{hp} ne {x} rupaye ki kitab aur {y} rupaye ka khilona kharida. kul kitne rupaye kharch hue?',x+y),
     (f'{hp} ne ₹{x} ki gend, ₹{y} ka balla aur ₹{z} ki topi kharidi. usne kul kitna paisa kharch kiya?',x+y+z),
     (f'{hp} ₹{round(x+y,2)} lekar mele gaya aur wahan ₹{x} kharch kiye. ab uske paas kitne rupaye bache hain?',y),
     (f'{hp} ne khane par ₹{round(x+y,2)} aur kapdon par ₹{x} kharch kiye. khane par kapdon se kitna {Z()} kharch kiya?',y),
     (f'{k} rupaye ke {g} noton se kitne rupaye honge?',T),
     (f'{T} rupaye ke khule chahiye to {k} ke kitne note aayenge?',g),
     (f'ek kaksha mein {a+b} vidyarthi hain. aaj {a} nahi aaye. aaj kitne vidyarthi aaye?',b),
     (f'{hp} ne {a+b} doston ko bulaya lekin {a} nahi aa sake. party mein kitne dost aaye?',b),
     (f'{a+b} mein se {a} vidyarthiyon ne daud mein bhag liya. kitne vidyarthiyon ne bhag nahi liya?',b),
     (f'{ho} {P()} {b} {nh[0]} hain. {hp} {P()} usse {k} guna {Z()} hain. {hp} {P()} kul {q} {nh[0]} hain?',b*k),
     (f'{hp} {P()} {b} {nh[0]} {th(nh)} aur usne {a} udhaar liye. ab uske paas {q} {nh[0]} hain?',a+b),
     (f'{ho} ne {hp} ko {a} {nh[0]} diye. {hp} {P()} pehle {b} {nh[0]} the. ab {hp} {P()} {q} {nh[0]} hain?',a+b),
     (f'{hp} {P()} {b} {nh[0]} the. {ho} ne use {a} aur diye. {hp} {P()} ab {q} {nh[0]} hain?',a+b),
     (f'{hp} {P()} {b} {nh[0]} the. {ho} ne use {a} {nh[0]} udhaar diye. {hp} {P()} ab {q} {nh[0]} honge?',a+b),
     (f'{hp} {P()} kuch {nh[0]} the. {ho} ne use {a} {nh[0]} aur diye. ab {hp} {P()} {a+b} {nh[0]} hain. pehle {hp} {P()} {q} {nh[0]} the?',b),
     (f'{hp} {P()} {b} {nh[0]} hain. use kul {a+b} chahiye. use aur {q} {nh[0]} chahiye?',a),
     (f'{hp} ne {a} {nh[0]} kharide. {ho} ne {hp} se {ri(1,a)} {nh[0]} le liye.' if False else f'{hp} ki tokri mein {a} {nh[0]} hain. usme {b} {nh[0]} aur daale to kul {q} honge?',a+b),
     (f'ek ghante mein gaadi {k} kilometer chalti hai. {g} ghante mein kitni door jayegi?',T),
     (f'{hp} har din {k} rupaye bachata hai to {g} din mein kitne rupaye bachayega?',T),
     (f'{hp} ne pehle din {a} aur dusre din {b} {nh[0]} beche. do din mein kul {q} {nh[0]} beche?',a+b),
     (f'ek khel mein pehle round mein {a} ank mile, dusre mein {b} ank mile aur aakhiri mein {d} ank mile. kul kitne ank hue?',a+b+d),
     (f'{hp} ne {hp} ke liye' if False else f'{hp} {P()} {a+b} {nh[0]} the. {ho} ne unme se {a} {nh[0]} khareed liye. {hp} {P()} ab {q} {nh[0]} bache?',b),
     (f'{hp} ne bechne ke liye {a+b} {nh[0]} ikattha kiye. mele mein {a} bik gaye. ab {q} {nh[0]} hain?',b),
     (f'party mein {a} bade aur {b} bachche the. har ek ne {k} {nh[0]} khaye. kul {q} {nh[0]} khaye gaye?',(a+b)*k),
     (f'ek hafte mein {hp} ne somvar ko {a} km aur mangal ko {b} km daud lagayi. {g} hafte aise hi daude to kul kitne km hue?',(a+b)*g),
     (f'{hp} {P()} {b} {nh[0]} the, usne {a} aur kharide. baad mein usne {d} {c([m for m in NH if m!=nh])[0]} kharide. {hp} {P()} kul {q} {nh[0]} hain?',a+b)]
    t,v=c(L); 
    if R.random()<.12: t=(dis_e(p,o,n) if ord(t[0])<128 and L.index((t,v))<20 else dis_h(hp,ho,nh))+' '+t
    put(t,v,'more')

def nothing():
    a,b,d=ri(1,60),ri(1,60),ri(2,20); y1,y2=ri(1850,2030),ri(1850,2030); p,o=E(); hp,ho=H(); n=c(NE); nh=c(NH); t=ri(1,12); u=ri(1,12)
    L=[f'How much do {d} iphone {ri(11,17)} cost?',f'How much is an iphone {ri(11,17)} with {c([128,256,512])} gb?',f'How many people died between {y1} and {y2}?',f'How many matches did India win in {y1} and {y2}?',f'How many goals did Messi score in {y1} against {d} teams?',f'What happened between {y1} and {y2}?',f'How much sleep does a {a} year old need in {b} hours?',f'How many calories are in {d} eggs and {a} grams of rice?',f'I have a meeting at {t} and another at {u}. How much time do I need to get ready?',f'How long does it take to boil {d} eggs for {a} people?',f'How far is it from highway {a} to gate {b}?',f'How much water should I drink if I am {a} years old and weigh {b} kg?',f'How many episodes are in season {t} and season {u} of the show?',f'How old was the king in {y1} when the war of {y2} began?',f'How many followers do I need for {a} dollars from {b} posts?',f'My flight is at {t} and lands at {u}. How many bags can I take?',f'How much does a {a} inch tv cost in {y1}?',f'How many days should I post reels, {d} or {a}?',f'How much money do I need to retire at {a} if I start at {b}?',f'{p} has {a} {n}. {o} is {b} years old. How many friends does {p} have?',f'{p} has {a} {n} and {b} {c(BE)}. How much does each of the {n} weigh?',f'{p} bought {a} {n} on {b} March. How much did he pay?',
     f'{d} iphone {ri(11,17)} kitne ke aayenge?',f'{y1} aur {y2} mein India ne kitne match jeete?',f'{t} baje meeting hai aur {u} baje train, kitne baje nikalna chahiye?',f'{a} saal ki umar mein {b} kilo wajan ke liye kitna pani peena chahiye?',f'{d} ande aur {a} gram chawal mein kitni calories hoti hain?',f'season {t} aur season {u} mein kitne episode hain?',f'{y1} se {y2} tak kitne pradhan mantri bane?',f'{hp} {P()} {a} {nh[0]} hain aur {ho} {b} saal ka hai. {hp} ke kitne dost hain?',f'{a} reels aur {b} post ke baad kitne follower badhenge?',f'{t} tarikh ko {u} baje kitne log aayenge?',f'mera beta {a} saal ka hai, class {d} mein hai, use kitna padhna chahiye?',f'{a} inch ka tv {y1} mein kitne ka tha?',f'{d} logon ke liye {a} minute mein kitna khana banau?',f'gaadi number {a} aur gate {b} kitni door hai?',f'aaj {a} degree hai aur kal {b} tha, garmi kitni der rahegi?',f'{hp} ne {a} {nh[0]} kharide aur {ho} {b} baje aaya. kitne paise lage?']
    out.append({'q':c(L),'a':None,'src':'made','k':'none'})
F=[nothing]*4+[more]*14+[change]*6+[unknown]*4+[combine]*4+[compare]*4+[times]*2+[groups]*7+[steps]*5+[switch]*2+[switch2]
while len(out)<int(sys.argv[1]): c(F)()
json.dump(out,open('made.json','w'),ensure_ascii=False)
for r in R.sample(out,14): print(r['k'],'|',r['q'],'=>',r['a'])

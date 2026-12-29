import json,sys,time,numpy as np,jax,jax.numpy as jnp
from functools import partial
T=json.load(open('templates.json')); NR=1+max(r for t in T.values() for x in t for r in x['roles']); NS=1+max(x['s'] for t in T.values() for x in t)
TP={}
for n,t in T.items():
    n=int(n); S=np.array([x['s'] for x in t]); Rl=np.array([x['roles'] for x in t]); L=np.zeros((len(t),3,3),int); LM=np.zeros((len(t),3),np.float32)
    for i,x in enumerate(t):
        for j,l in enumerate(x['links'][:3]): L[i,j]=l; LM[i,j]=1
    TP[n]=(S,Rl,L,LM)
V=6000; DW=64; DT=16; H=96; M=128
NT=[16,2,2,4,2]
def load(name): return [json.loads(l) for l in open(f's_{name}.jsonl')]
def init(key):
    k=iter(jax.random.split(key,40)); g=lambda *s,sc=None: jax.random.normal(next(k),s)*(sc or (1/np.sqrt(s[0])))
    p={'emb':g(V,DW,sc=.3)}
    for i,n in enumerate(NT): p[f't{i}']=g(n,DT,sc=.2)
    for l,d in((0,DW+DT),(1,2*H)):
        for dr in 'fb': p[f'g{l}{dr}W']=g(d,3*H); p[f'g{l}{dr}U']=g(H,3*H); p[f'g{l}{dr}b']=jnp.zeros(3*H)
    p['qa']=g(2*H,1)
    p['r1']=g(4*H+2*H,M); p['r1b']=jnp.zeros(M); p['r2']=g(M,NR)*.1
    p['p1']=g(4*H+2*H,M); p['p1b']=jnp.zeros(M); p['p2']=g(M,4)*.1
    p['s1']=g(4*H,M); p['s1b']=jnp.zeros(M); p['s2']=g(M,NS)*.1; p['s3']=g(M,1)*.1; p['nb']=jnp.zeros((7,1))
    p['kind']=jnp.zeros((NS,10)); p['sn']=jnp.zeros((7,NS))
    return p
def gru(p,n,x,mask,rev):
    W=x@p[n+'W']+p[n+'b']; U=p[n+'U']
    def f(h,i):
        w,m=i; u=h@U; z=jax.nn.sigmoid(w[:,:H]+u[:,:H]); r=jax.nn.sigmoid(w[:,H:2*H]+u[:,H:2*H]); c=jnp.tanh(w[:,2*H:]+(r*h)@U[:,2*H:]); y=(1-z)*h+z*c; y=jnp.where(m[:,None],y,h); return y,y
    return jnp.moveaxis(jax.lax.scan(f,jnp.zeros((x.shape[0],H)),(jnp.moveaxis(W,1,0),mask.T),reverse=rev)[1],0,1)
def drop(key,x,r): return x if key is None else x*jax.random.bernoulli(key,1-r,x.shape)/(1-r)
def logits(p,n,words,tags,mask,at,kinds,key=None):
    ks=[None]*6 if key is None else list(jax.random.split(key,6))
    if key is not None: words=jnp.where(jax.random.bernoulli(ks[0],.1,words.shape)&(words>2),0,words)
    x=jnp.concatenate([p['emb'][words]*(words>0)[...,None],sum(p[f't{i}'][tags[...,i]] for i in range(5))],-1); x=drop(ks[1],x,.3)
    for l in (0,1): x=jnp.concatenate([gru(p,f'g{l}f',x,mask,False),gru(p,f'g{l}b',x,mask,True)],-1); x=drop(ks[2+l],x,.35)
    asked=(tags[...,1]==1)&mask; a=jnp.where(asked,(x@p['qa'])[...,0],-1e9); q=(jax.nn.softmax(a,1)[...,None]*x).sum(1); q=jnp.where(asked.any(1)[:,None],q,x.mean(1))
    al=(x*mask[...,None]).sum(1)/mask.sum(1)[:,None]
    h=jnp.take_along_axis(x,at[...,None],1); B=h.shape[0]; Q=jnp.broadcast_to(q[:,None],(B,n,2*H)); A=jnp.broadcast_to(al[:,None],(B,n,2*H))
    r=jnp.tanh(jnp.concatenate([h,Q,A],-1)@p['r1']+p['r1b']); r=drop(ks[4],r,.2)@p['r2']
    hi=jnp.broadcast_to(h[:,:,None],(B,n,n,2*H)); hj=jnp.broadcast_to(h[:,None],(B,n,n,2*H)); QQ=jnp.broadcast_to(q[:,None,None],(B,n,n,2*H))
    pr=jnp.tanh(jnp.concatenate([hi,hj,QQ],-1)@p['p1']+p['p1b'])@p['p2']
    s0=drop(ks[5],jnp.tanh(jnp.concatenate([q,al],-1)@p['s1']+p['s1b']),.2); s=s0@p['s2']+p['sn'][n]
    S,Rl,L,LM=TP[n]; z=s[:,S]+p['kind'][S,kinds]
    for i in range(n): z=z+r[:,i][:,Rl[:,i]]
    for j in range(3): z=z+pr[:,L[:,j,1],L[:,j,2],L[:,j,0]]*LM[:,j]
    z=jnp.where(kinds==9,-1e9,z); return jnp.concatenate([z,(s0@p['s3'])[:,:1]+p['nb'][n]],1)
def loss(p,n,b,key):
    z=logits(p,n,b['words'],b['tags'],b['mask'],b['at'],b['kinds'],key); lp=jax.nn.log_softmax(z); g=jax.scipy.special.logsumexp(jnp.where(b['ok'],lp,-1e9),1); return -(g*b['w']).mean()
@partial(jax.jit,static_argnums=(4,))
def step(p,m,v,avg,n,b,key,lr,t):
    l,g=jax.value_and_grad(loss)(p,n,b,key); gn=jnp.sqrt(sum((x*x).sum() for x in jax.tree.leaves(g))); g=jax.tree.map(lambda x:x*jnp.minimum(1,2/gn),g)
    m=jax.tree.map(lambda a,b:.9*a+.1*b,m,g); v=jax.tree.map(lambda a,b:.999*a+.001*b*b,v,g)
    p=jax.tree.map(lambda a,x,y:a*(1-lr*.02)-lr*(x/(1-.9**t))/(jnp.sqrt(y/(1-.999**t))+1e-8),p,m,v); avg=jax.tree.map(lambda a,x:a*.999+x*.001,avg,p); return p,m,v,avg,l
test=jax.jit(lambda p,n,b:jax.nn.log_softmax(logits(p,n,b['words'],b['tags'],b['mask'],b['at'],b['kinds'])),static_argnums=(1,))
def batches(rows,B,rng,W):
    d={}
    for r in rows: d.setdefault((r['n'],next(s for s in (24,40,64,112) if len(r['words'])<=s)),[]).append(r)
    out=[]
    for (n,s),l in d.items():
        if rng is not None: rng.shuffle(l)
        for i in range(0,len(l),B):
            c=l[i:i+B]
            if rng is not None and len(c)<B: c=c+l[:B-len(c)]
            if len(c)<B: c=c+[c[0]]*(B-len(c))
            out.append((n,s,c))
    if rng is not None: rng.shuffle(out)
    return out
def pack(n,s,c,W):
    B=len(c); w=np.zeros((B,s),np.int32); t=np.zeros((B,s,5),np.int32); m=np.zeros((B,s),bool); C=len(TP[n][0]); k=np.zeros((B,C),np.int32); ok=np.zeros((B,C+1),bool)
    for i,r in enumerate(c): L=len(r['words']); w[i,:L]=r['words']; t[i,:L]=r['tags']; m[i,:L]=1; k[i]=np.frombuffer(r['kinds'].encode(),np.uint8)-48; ok[i,r['ok']]=1
    return dict(words=w,tags=t,mask=m,at=np.array([r['at'] for r in c]),kinds=k,ok=ok,w=np.array([W.get(r['src'],1.) for r in c],np.float32))
def scores(p,rows):
    out={}
    for n,s,c in batches(rows,32,None,{}):
        lp=np.asarray(test(p,n,pack(n,s,c,{})))
        for r,l in zip(c,lp): out[r['k']]=l
    return out
def judge(rows,out):
    res=[]
    for r in rows:
        z=out[r['k']]; C=len(TP[r['n']][0]); i=int(np.argmax(z[:C])); res.append((r['src'],i in r['ok'] and r['ok'][0]<C,float(np.exp(z[i]))))
    for s in sorted({o[0] for o in res}):
        r=[o for o in res if o[0]==s]; line=f'{s:8} {len(r):4} best {np.mean([o[1] for o in r]):.3f} '
        for th in (.5,.7,.8,.9,.95): k=[o for o in r if o[2]>=th]; line+=f'| ≥{th}: {len(k)/len(r):.2f} {np.mean([o[1] for o in k]) if k else 0:.3f} '
        print(line,flush=True)
def fit(rows,epochs,seed=0,lr=2e-3,B=32,dev=None,W={'gsm':.35,'hindi':1.5,'made':.5}):
    rng=np.random.default_rng(seed); p=init(jax.random.PRNGKey(seed)); z=jax.tree.map(jnp.zeros_like,p); m,v,avg=z,z,p; key=jax.random.PRNGKey(seed+1); t=0; total=None
    for ep in range(epochs):
        bs=batches(rows,B,rng,W); total=total or epochs*len(bs); t0=time.time(); tl=0
        for n,s,c in bs:
            t+=1; key,k=jax.random.split(key); l_=lr*min(1,t/300)*(1-.95*t/(total+1)); p,m,v,avg,l=step(p,m,v,avg,n,pack(n,s,c,W),k,l_,t); tl+=float(l)
        print('epoch',ep+1,len(bs),'loss %.3f'%(tl/len(bs)),'%.0fs'%(time.time()-t0),flush=True)
        if dev and (ep%3==2 or ep==epochs-1): judge(dev,scores(avg,dev))
    return avg
if __name__=='__main__':
    A=load('train')+load('made')[:int(sys.argv[2])]; D=load('devrows'); p=fit(A,int(sys.argv[1]),seed=int(sys.argv[3]),dev=D); np.savez(sys.argv[4],**{k:np.asarray(v) for k,v in p.items()})

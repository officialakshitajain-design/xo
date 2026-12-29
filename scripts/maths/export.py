import numpy as np,json,base64,sys
out={'hidden':96,'words':64,'tag':16,'mid':128,'weights':{}}
p=dict(np.load(sys.argv[1])); out['roles']=p['r2'].shape[1]; out['shapes']=p['s2'].shape[1]; p['s3']=p['s3'].reshape(-1) if 's3' in p else None; p['nb']=p['nb'].reshape(-1)
for k,v in p.items():
    v=np.asarray(v,np.float32); f=v.reshape(-1,v.shape[-1]); sc=np.abs(f).max(0)/127+1e-9 if v.ndim==2 and k!='qa' and v.shape[1]>1 else np.array([np.abs(f).max()/127+1e-9]); q=np.clip(np.round(f/sc),-127,127).astype(np.int8)
    out['weights'][k]={'s':[float('%.5g'%x) for x in sc],'d':base64.b64encode(q.tobytes()).decode()}
s="// Made by scripts/maths/export.py. The learned weights for maths-words-net.js, one byte each.\nexport const JUDGE = JSON.parse('"+json.dumps(out)+"');\n"; open(sys.argv[2],'w').write(s); print(len(s)/1e6,'MB')

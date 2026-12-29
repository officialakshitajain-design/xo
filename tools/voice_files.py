"""Makes the voice files XO downloads, from Supertonic 3. Usage: python tools/voice_files.py SOURCE OUT
SOURCE is a copy of https://huggingface.co/Supertone/supertonic-3 (onnx/, voice_styles/, LICENSE). Needs: numpy onnx onnxruntime.
Writes the files for the web page's voice/ folder, and prints the list for app/core/voices.js."""
import io,contextlib,hashlib,json,os,shutil,sys,logging,tempfile
import numpy as np, onnx
from onnx import numpy_helper as nh, helper as h, TensorProto as T
from onnxruntime.quantization import quantize_dynamic, QuantType
src,final=sys.argv[1:3]; os.makedirs(final,exist_ok=True); out=tempfile.mkdtemp(); logging.disable(50)
def small(m,least=60000):
    init={i.name:int(np.prod(i.dims)) for i in m.graph.initializer}; skip=[]
    for n in m.graph.node:
        if n.op_type in('Conv','MatMul'):
            group=[a.i for a in n.attribute if a.name=='group']
            if max([init.get(i,0) for i in n.input]or[0])<least or (group and group[0]>1): skip.append(n.name)
    return skip
# The two big text and speech parts work in whole numbers: a quarter of the size, twice as fast.
for n in ['text_encoder','vector_estimator']:
    with contextlib.redirect_stdout(io.StringIO()):
        quantize_dynamic(f'{src}/onnx/{n}.onnx',f'{out}/{n}.onnx',weight_type=QuantType.QUInt8,nodes_to_exclude=small(onnx.load(f'{src}/onnx/{n}.onnx')))
# The part that makes the sound is spoiled by whole numbers, so its weights are only stored at half precision.
for n in ['vocoder','duration_predictor']:
    m=onnx.load(f'{src}/onnx/{n}.onnx'); casts=[]
    for i in m.graph.initializer:
        if i.data_type!=T.FLOAT or np.prod(i.dims)<4096: continue
        a=nh.to_array(i).astype(np.float16); name=i.name; i.CopyFrom(nh.from_array(a,name+'_half')); casts.append(h.make_node('Cast',[name+'_half'],[name],to=T.FLOAT))
    nodes=list(m.graph.node); del m.graph.node[:]; m.graph.node.extend(casts+nodes); onnx.save(m,f'{out}/{n}.onnx')
for v in ['F1','F2','F3','F4','F5','M1','M2','M3','M4','M5']:
    j=json.load(open(f'{src}/voice_styles/{v}.json'))
    a=np.concatenate([np.array(j[k]['data'],np.float32).reshape(-1) for k in('style_ttl','style_dp')]); assert a.size==50*256+8*16
    a.tofile(f'{out}/{v}.bin')
idx=np.array(json.load(open(f'{src}/onnx/unicode_indexer.json')),np.int32); assert idx.max()<32768
idx.astype('<i2').tofile(f'{out}/letters')
# Pieces of 16 MB, so a download that stops goes on where it was.
PART=16*1024*1024; table={}
for name,file in [('duration','duration_predictor.onnx'),('text','text_encoder.onnx'),('estimator','vector_estimator.onnx'),('vocoder','vocoder.onnx'),('letters','letters')]+[(v,v+'.bin') for v in ['F1','F2','F3','F4','F5','M1','M2','M3','M4','M5']]:
    data=open(f'{out}/{file}','rb').read(); table[name]=[]
    for k in range(0,len(data),PART):
        piece=data[k:k+PART]; path=f'{name}-{k//PART}.bin'; open(f'{final}/{path}','wb').write(piece)
        table[name].append([path,len(piece),hashlib.sha256(piece).hexdigest()[:32]])
shutil.copy(f'{src}/LICENSE',f'{final}/LICENSE.txt'); shutil.rmtree(out)
open(f'{final}/NOTICE.txt','w').write("""These files are Supertonic 3 by Supertone Inc. (https://huggingface.co/Supertone/supertonic-3), under the BigScience Open RAIL-M
License in LICENSE.txt. CHANGED: the weights were made smaller by XO's tools/voice_files.py (whole numbers in the text and
estimator parts, half precision in the others), and the files were cut into pieces. Anyone who uses them must keep to the use
restrictions in paragraph 5 and Attachment A of the license. Among other things: say that the voice is made by a machine, do not
pretend to be a real person, and do not use it for medical advice, for harming people or for anything unlawful.
""")
print('export const FILES = {\n'+'\n'.join(f"  {k}: {json.dumps(v)}," for k,v in table.items()).replace('"',"'")+'\n};')
print('// total',sum(p[1] for v in table.values() for p in v))

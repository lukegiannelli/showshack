import sys; sys.path.insert(0,'/home/claude/work')
from icons import *
import time
st=sys.argv[1]; names=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2]!='all' else list(I); S=int(sys.argv[3]) if len(sys.argv)>3 else 192
for n in names:
    t=time.time()
    try: base(st,n); shoot(f'{W}out/{st}/ic/{n}.png',S,S,40); print('OK',n,round(time.time()-t,1),flush=True)
    except Exception as e: import traceback; print('FAIL',n,repr(e)[:200],traceback.format_exc()[-300:],flush=True)

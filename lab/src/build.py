import re,os,shutil,glob,json,math,sys
from PIL import Image
W='/home/claude/work/';SRC='/home/claude/showshack/';A=W+'app/'
shutil.rmtree(A,ignore_errors=True)
shutil.copytree(SRC,A,ignore=shutil.ignore_patterns('.git','.github','.claude','scripts','supabase','docs','tests','shots','lab','lab.css','*.md','CNAME','.nojekyll','.gitignore'))
L=A+'lab/'
def sv(im,p,q=86): os.makedirs(os.path.dirname(p),exist_ok=True); im.save(p,quality=q,method=6) if p.endswith('webp') else im.convert('RGB').save(p,quality=q)
names=None
for st in('polish','clay'):
    O=f'{W}out/{st}/'; D=L+st+'/'
    ns=[]
    for f in sorted(glob.glob(O+'ic/*.png')):
        n=os.path.basename(f)[:-4]; sv(Image.open(f),f'{D}ic/{n}.webp',88)
        if '@' not in n and n not in('after','tent','move'): ns.append(n)
    names=ns
    import base64; json.dump({os.path.basename(f)[:-5]:base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob(D+'ic/*.webp'))},open(D+'icons.json','w')); shutil.copy(D+'ic/star.webp',D+'star.webp'); shutil.rmtree(D+'ic')
    for n,q in(('hut',90),('title',92),('car',90),('ramen',88),('food-bg',84),('afters-bg',84)):
        if os.path.exists(O+n+'.png'): sv(Image.open(O+n+'.png'),D+n+'.webp',q)
    for n in('header','sky','shore','water','nebula'):
        if os.path.exists(O+n+'.png'): sv(Image.open(O+n+'.png'),D+n+'.jpg',86)
    if os.path.exists(O+'tex.png'):
        # near-white relief so it can be multiplied over any colour; mirrored so it tiles
        from PIL import ImageOps,ImageFilter,ImageChops
        t=Image.open(O+'tex.png').convert('L').filter(ImageFilter.GaussianBlur(1.1)); lo=t.filter(ImageFilter.GaussianBlur(60)); t=ImageChops.subtract(t,lo,scale=1.0,offset=236); h=t.resize((300,300)); m=Image.new('L',(600,600)); m.paste(h,(0,0)); m.paste(ImageOps.mirror(h),(300,0)); m.paste(ImageOps.flip(m.crop((0,0,600,300))),(0,300)); sv(m,D+'tex.jpg',80)
    for k,c in(('disco',6),('globe',12)):
        fs=sorted(glob.glob(O+f'fr/{k}*.png'))
        if fs:
            s=Image.new('RGBA',(c*220,math.ceil(len(fs)/c)*220))
            for i,f in enumerate(fs): s.paste(Image.open(f),((i%c)*220,(i//c)*220))
            sv(s,D+k+'.webp',80)
    # home-screen icon + link preview, composed from the same renders
    if os.path.exists(O+'header.png'):
        hd=Image.open(O+'header.png').convert('RGBA'); hut=Image.open(O+'hut.png'); w,h=hd.size
        ic=hd.crop(((w-h)//2,0,(w+h)//2,h)).resize((512,512)); q=hut.resize((456,456)); ic.paste(q,(28,40),q); sv(ic.convert('RGB'),D+'icon.webp',90); ic.convert('RGB').save(D+'icon-512.png')
        og=hd.resize((1260,630)).crop((30,0,1230,630)); q=hut.resize((500,500)); og.paste(q,(350,130),q); t=Image.open(O+'title.png'); t=t.resize((1000,int(1000*230/1280))); og.paste(t,(100,6),t); sv(og,D+'og.jpg',88)
# code: icon signatures for one-off drawings in the app's own files
src=lambda f:open(SRC+f).read()
learn=[]
tp=re.search(r"const TP=\{(.*?)\};",src('night.js'),re.S).group(1)
m=dict(meet='pin',eat='food',show='ticket',after='moon',house='home',other='sparkles',gas='fuel',money='money',search='search',trash='trash')
for k,v in re.findall(r"(\w+):'([^']+)'",tp): learn.append((v,m[k]))
for k,ic in re.findall(r'\{k:"(\w+)".*?icon:\'([^\']+)\'',src('b.js')): learn.append((ic,{'stage':'mic','move':'dance'}.get(k,k)))
for k,ic in re.findall(r"(food|after):\{name:.*?icon:'([^']+)'",src('spots.js'),re.S): learn.append((ic,'moon' if k=='after' else k))
ih=src('index.html')
learn.append((re.search(r'data-tab="saved"><svg[^>]*>(.*?)</svg>',ih).group(1),'star')); learn.append((re.search(r'id="bSetBtn".*?<svg[^>]*>(.*?)</svg>',ih,re.S).group(1),'gear'))
learn.append((re.search(r'viewBox="0 0 24 24" aria-hidden="true">(.*?)</svg>You',src('you.js')).group(1),'person')); learn.append((re.search(r"const CLOCK='<svg[^>]*>(.*?)</svg>",src('spots.js')).group(1),'clock'))
learn.append((re.search(r"const NEON8='<svg[^>]*>(.*?)</svg>",src('app.js')).group(1),'pool'))
learn.append(('<circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/>','search'))
learn.append(('<path d="M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>','sparkles'))
t=re.search(r"TRAIN='([^']+)'",src('b.js'))
if t: learn.append((t.group(1),'train'))
js=open(W+'src/lab.js').read().replace('/*LEARN*/',json.dumps(learn)+'.forEach(([h,n])=>learn(h,n));').replace('/*NAMES*/[]',json.dumps(names))
open(L+'lab.js','w').write(js); shutil.copy(W+'src/lab.css',A+'lab.css')
os.makedirs(L+'models',exist_ok=True); [shutil.copy(W+f,L+'models/') for f in('kit.py','icons.py','scenes.py','run_icons.py')]
# index: add the lab, drop install / service worker / counting so the test copy leaves no trace on the real app
def sub(a,b,s,n=1):
    assert a in s,a[:60]; return s.replace(a,b,n)
ih=sub('<title>The Show Shack</title>','<title>Show Shack style test</title>\n<meta name="claude:search" content="A private test copy of The Show Shack, a Southern California live show finder app, with a switcher between its original look, a glossy 3D toy look and a 1970s modelling clay look. Tap a style to restyle the whole app, or open All art to see every icon and scene.">\n<meta name="robots" content="noindex">',ih)
ih=sub('</head>','<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400..700&family=Nunito:wght@400..900&display=swap">\n<link rel="stylesheet" href="lab.css?v=1">\n<script>(()=>{let k="polish";try{k=localStorage.getItem("lab-skin")||k;}catch(e){}if(/^(polish|clay)$/.test(k))document.documentElement.dataset.skin=k;try{if(!localStorage.getItem("shack-onboarded")){localStorage.setItem("shack-onboarded","1");localStorage.setItem("shack-new",WNVER);}}catch(e){}})();</script>\n</head>',ih)
wn=re.search(r'WN_VER="([^"]+)"',src('b.js')).group(1); ih=ih.replace('WNVER','"'+wn+'"')
[os.remove(A+x) for x in ('icon-512.png','icon-maskable-512.png','icon-maskable-192.png','manifest.webmanifest','og.jpg') if os.path.exists(A+x)]
ih=re.sub(r'<link rel="manifest"[^>]*>\n','',ih); ih=re.sub(r'<script src="track.js[^>]*></script>\n','',ih)
ih=sub('</body>','<script src="lab/lab.js?v=1"></script>\n</body>',ih)
if not ih.lower().startswith('<!doctype html>'): raise SystemExit('doctype')
open(A+'index.html','w').write(ih)
d=src('disco.js')
d=sub('    for(const t of tiles){','    const sk=!bp&&window.LAB&&LAB.ball(g,"disco",th,c,r);if(!sk)for(const t of tiles){',d)
d=sub('    if(bp<1){\n      const gr=','    if(bp<1){if(!sk){\n      const gr=',d); d=sub('g.arc(c,c,r,0,6.2832);g.fill();g.globalAlpha=1;\n      const pulse','g.arc(c,c,r,0,6.2832);g.fill();g.globalAlpha=1;}\n      const pulse',d)
d=sub('if(bp<1){g.globalAlpha=1-bp;g.fillStyle="#0b0816"','if(bp<1&&!document.documentElement.dataset.skin){g.globalAlpha=1-bp;g.fillStyle="#0b0816"',d)
i=d.index('function drawGlobe()'); g=d[i:]
g=sub('    if(bp<1){g.globalAlpha=1-bp;','    const sk=!bp&&window.LAB&&LAB.ball(g,"globe",th,c,r);if(!sk&&bp<1){g.globalAlpha=1-bp;',g); g=sub('    for(const d of LAND){','    if(!sk)for(const d of LAND){',g); d=d[:i]+g
i=d.index('function drawRamen()'); g=d[i:]
g=sub('    if(bp<1){g.globalAlpha=fade;','    const sk=!bp&&window.LAB&&LAB.ball(g,"ramen",th,c,78);if(!sk&&bp<1){g.globalAlpha=fade;',g); g=sub('    for(const {t,x,y} of tops){','    if(!sk)for(const {t,x,y} of tops){',g); g=sub('      const bob=','      if(!sk){const bob=',g); g=sub('g.stroke();});g.restore();\n','g.stroke();});g.restore();}\n',g); d=d[:i]+g
d=sub('window.DISCO={','addEventListener("lab",()=>{try{draw();}catch(e){}});window.DISCO={',d)
open(A+'disco.js','w').write(d)
sw=A+'sw.js'; os.path.exists(sw) and os.remove(sw)
print(len(names),'icons',sum(len(f) for _,_,f in os.walk(A)),'files',round(sum(os.path.getsize(os.path.join(r,x)) for r,_,f in os.walk(A) for x in f)/1e6,1),'MB')

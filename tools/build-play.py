"""Build the ONE playable distribution for GitHub Releases and itch.io.
Run after npm run build. The existing play/ directory holds the cleared
starter assets, maps and local third-party code; it is a generated staging
directory, NOT a second source checkout. Never publish automatically.
"""
import argparse,hashlib,json,os,re,struct,zlib
from pathlib import Path
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path(__file__).resolve().parents[1])
p.add_argument('--zip',type=Path)
p.add_argument('--manifest',type=Path)
args=p.parse_args();root=args.repo.resolve();play=root/'play';src=root/'launcher'
def digest(data):return hashlib.sha256(data).hexdigest()
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Build marker changed: '+a[:80])
 return s.replace(a,b,1)
def write(name,data):
 path=play/name; path.parent.mkdir(parents=True,exist_ok=True);tmp=path.with_name(path.name+'.tmp')
 tmp.write_bytes(data if isinstance(data,bytes) else data.encode());os.replace(tmp,path)
# Asset list deliberately enumerates exactly what may ship. No private input
# character, reports, home paths, user downloads or raw project directories.
static=['character.bin','MAP-SOURCES.txt','logo.svg','landmarks/index.json','landmarks/my-landmarks.json',
 'vendor/fflate.module.js','vendor/fflate-LICENSE.txt',
 'three/LICENSE','three/build/three.core.js','three/build/three.module.js',
 'three/examples/jsm/controls/OrbitControls.js','three/examples/jsm/loaders/GLTFLoader.js',
 'three/examples/jsm/exporters/GLTFExporter.js','three/examples/jsm/utils/BufferGeometryUtils.js']
for k in ['koenji','asakusa','miyajima','ueno','kiyomizu','fushimi','todaiji','horyuji']:static.extend([k+'.json',k+'.jpg'])
for n in static:
 f=play/n
 if not f.is_file() or f.is_symlink():raise SystemExit('Missing approved starter asset: '+n+'; extract the shared starter ZIP into play/ first.')
# Only the prepared packed starter; never distribute generation weights or source files.
packed=(play/'character.bin').read_bytes()
if digest(packed)!='37ce71fee863b316758100dfdbaab9d605f20fa002bbd74cd633f3e42288b7ef':raise ValueError('Starter changed: check provenance and update the expected digest before distributing.')
runtime=zlib.decompress(packed)
if runtime[:4]!=b'glTF' or struct.unpack_from('<I',runtime,8)[0]!=len(runtime):raise ValueError('Invalid starter')
runtime_bytes=len(runtime);del runtime
engine=root/'dist/.hakoniwa-engine.html';html=(engine if engine.is_file() else root/'dist/hakoniwa.html').read_text(); bundle=(root/'dist/hakoniwa.js').read_text()
assert 'HAKONIWA_DIRECT_PAYLOAD' not in html,'Build the source engine before packaging'
assert 'showTown' in bundle and 'loadCharacter' in bundle and 'export default' in bundle
head,foot=html.split('<!--HAKONIWA_START-->')
head,init=head.split('<script>globalThis.HAKONIWA_ASSETS = ')
data,rest=init.split('</script>');assert not rest.strip()
head=once(head,'<body>','<body class="starting">\n'+(src/'welcome.html').read_text())
head=once(head,'<section id="panel" aria-label="Settings">','<section id="panel" class="closed" aria-label="Settings">')
cdn='https://cdn.jsdelivr.net/npm/three@0.180.0/';assert head.count(cdn)==2
head=head.replace(cdn,'./three/')
head=once(head,'"three/addons/":"./three/examples/jsm/"','"three/addons/":"./three/examples/jsm/","three/addons/libs/fflate.module.js":"./vendor/fflate.module.js"')
foot=foot.split('</script>',1)[1]
entry=once((src/'entry.js').read_text(),'__STARTER_SIZE__',str(runtime_bytes));entry=once(entry,'__TRANSFER_SIZE__',str(len(packed)))
files=list(static)
def output(name,data):write(name,data);files.append(name)
output('game.js',bundle);output('assets.js','globalThis.HAKONIWA_ASSETS = '+data+'\n')
output('index.html',head+'<script defer src="entry.js"></script>\n'+foot)
output('entry.js',entry);output('welcome.css',(src/'welcome.css').read_text())
for name in ['LICENSE','NOTICE.md','NOTICE.ja.md','THIRD_PARTY_FONTS.md','CHANGELOG.md','TAKANYAN-LICENSE.md','docs/REGIONAL.ja.md','docs/LANDMARKS.md']:
 f=root/name
 if not f.is_file(): # Development snapshots retain previously packaged docs.
  f=play/name
 raw=f.read_bytes()
 if name in ('docs/LANDMARKS.md','docs/REGIONAL.ja.md'):
  # The web archive omits source-only architectural notes.
  raw=raw.replace(b'](HERITAGE.ja.md)',b'](https://github.com/ntakafumi/hakoniwa-city/blob/v0.4.0/docs/HERITAGE.ja.md)')
 output(name,raw)
output('README.md',(src/'README.md').read_bytes());output('CHARACTER.txt',(src/'CHARACTER.txt').read_bytes())
assert len(set(files))==len(files) and len(set(n.lower() for n in files))==len(files)
assert all(n.isascii() and not n.startswith('/') and '..' not in Path(n).parts for n in files)
assert all(not any(s in (play/n).read_text() for s in ['/Users/','/private/tmp/','127.0.0.1']) for n in ['index.html','entry.js','game.js','welcome.css'])
from binding_keys import renderer_bytes
write('three/build/three.module.js',renderer_bytes(play))
sizes={n:(play/n).stat().st_size for n in files}
assert len(files)<1000 and sum(sizes.values())<500000000 and max(sizes.values())<200000000
m={'files':len(files),'extractedBytes':sum(sizes.values()),'largestBytes':max(sizes.values()),'longestPath':max(map(len,files)),'contents':{n:digest((play/n).read_bytes()) for n in sorted(files)},'starterTransferBytes':len(packed),'runtimeGLBBytes':runtime_bytes}
if args.zip:
 dest=args.zip.resolve();dest.parent.mkdir(parents=True,exist_ok=True);tmp=dest.with_name(dest.name+'.partial')
 with ZipFile(tmp,'w',ZIP_DEFLATED,compresslevel=4) as z:
  for name in sorted(files):
   info=ZipInfo(name,(2026,12,26,0,0,0));info.external_attr=0o100644<<16
   z.writestr(info,(play/name).read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=4)
 with ZipFile(tmp) as z:
  assert z.testzip() is None and sorted(z.namelist())==sorted(files)
  assert all(digest(z.read(n))==m['contents'][n] for n in files)
 os.replace(tmp,dest);m.update(zipBytes=dest.stat().st_size,zipSHA256=digest(dest.read_bytes()))
if args.manifest:
 args.manifest.parent.mkdir(parents=True,exist_ok=True);tmp=args.manifest.with_name(args.manifest.name+'.tmp')
 tmp.write_text(json.dumps(m,indent=2)+'\n');os.replace(tmp,args.manifest)
print(json.dumps({k:v for k,v in m.items() if k!='contents'},indent=2))

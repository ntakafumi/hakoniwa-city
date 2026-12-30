"""One-click local HTML with exactly the shared launcher; no local server.
The compiled HTML is a local/release artifact, not an MIT source file.
The hosted ZIP still uses separately fetched assets to avoid a large initial transfer.
"""
import argparse,base64,hashlib,json,os,re,struct,zlib
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,default=Path(__file__).resolve().parents[1]);args=p.parse_args()
r=args.repo.resolve();play=r/'play';launcher=r/'launcher';engine=r/'dist/.hakoniwa-engine.html'
html=engine.read_text();bundle=(r/'dist/hakoniwa.js').read_text();assert 'HAKONIWA_DIRECT_PAYLOAD' not in html
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Build marker changed: '+a[:80])
 return s.replace(a,b,1)
def safe(s):return re.sub(r'</script','<\\/script',s,flags=re.I).replace('<!--','<\\!--')
# Keep the exact vetted starter. Its bytes are decoded only on selection.
packed=(play/'character.bin').read_bytes();assert hashlib.sha256(packed).hexdigest()=='37ce71fee863b316758100dfdbaab9d605f20fa002bbd74cd633f3e42288b7ef'
runtime=zlib.decompress(packed);assert runtime[:4]==b'glTF' and struct.unpack_from('<I',runtime,8)[0]==len(runtime);runtime_bytes=len(runtime);del runtime
keys=['koenji','asakusa','miyajima','ueno','kiyomizu','fushimi','todaiji','horyuji']
def uri(f,mime):return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode()
css=(launcher/'welcome.css').read_text()
for k in keys:css=once(css,'url("'+k+'.jpg")','url("'+uri(play/(k+'.jpg'),'image/jpeg')+'")')
welcome=(launcher/'welcome.html').read_text()
welcome=once(welcome,'<link rel="stylesheet" href="welcome.css">','<style>'+css+'</style>')
welcome=once(welcome,'src="logo.svg"','src="'+uri(play/'logo.svg','image/svg+xml')+'"')
head,tail=html.split('<!--HAKONIWA_START-->')
from binding_keys import renderer_bytes
# Reuse the same renderer as the ZIP. Core and addons retain the pinned CDN.
cdn='https://cdn.jsdelivr.net/npm/three@0.180.0/build/'
module=renderer_bytes(play).replace(b"'./three.core.js'",("'"+cdn+"three.core.js'").encode())
module=b'/*\n'+(play/'three/LICENSE').read_bytes()+b'\n*/\n'+module
head=once(head,cdn+'three.module.js','data:text/javascript;base64,'+base64.b64encode(module).decode())
head=once(head,'<body>','<body class="starting">\n'+welcome)
head=once(head,'<section id="panel" aria-label="Settings">','<section id="panel" class="closed" aria-label="Settings">')
# Keep the old injection marker and bypass the welcome only for explicit
# external embedding commands (Colab, QA, export-sim), not for normal opens.
tail=tail.split('</script>',1)[1]
payload=['<!-- HAKONIWA_DIRECT_PAYLOAD: local/release artifact, separately licensed assets -->']
for k in keys:
 raw=json.loads((play/(k+'.json')).read_text())
 assert raw['format']=='hakoniwa-raw-v1'
 payload.append('<script type="application/json" id="direct-map-'+k+'">'+safe(json.dumps(raw,ensure_ascii=False,separators=(',',':'))).replace('<\\!--','\\u003c!--')+'</script>')
for name,source in [('license',r/'TAKANYAN-LICENSE.md'),('sources',play/'MAP-SOURCES.txt'),('fflate',play/'vendor/fflate.module.js'),('fflate-license',play/'vendor/fflate-LICENSE.txt')]:
 text=json.dumps(source.read_text(),ensure_ascii=False).replace('<','\\u003c')
 payload.append('<script type="application/json" id="direct-'+name+'">'+text+'</script>')
payload.append('<script type="application/octet-stream" id="direct-character">'+base64.b64encode(packed).decode()+'</script>')
setup="""<script>
{
 const get=id=>document.getElementById('direct-'+id);
 const initial=globalThis.HAKONIWA_START;
 const bypass=!!initial&&Object.keys(initial).length>0;
 let resolve,reject;const app=new Promise((a,b)=>{resolve=a;reject=b});app.catch(()=>{});
 const content=id=>JSON.parse(get(id).textContent);
 const blob=(id,type)=>URL.createObjectURL(new Blob([content(id)],{type}));
 const licenseUrl=URL.createObjectURL(new Blob([content('license'),'\\n\\n--- fflate third-party license ---\\n',content('fflate-license')],{type:'text/plain;charset=utf-8'})),sourcesUrl=blob('sources','text/plain;charset=utf-8');
 document.querySelector('#welcome a[href="MAP-SOURCES.txt"]').href=sourcesUrl;
 let fflate;
 globalThis.HAKONIWA_DIRECT={bypass,app,resolve,reject,licenseUrl,
   town(key){const node=get('map-'+key);if(!node)throw Error('Unknown sample');return JSON.parse(node.textContent)},
   starterResponse(signal){
     const data=get('character').textContent;let offset=0;const chunk=262144;
     return new Response(new ReadableStream({pull(controller){
       if(signal.aborted){controller.error(new DOMException('Cancelled','AbortError'));return}
       if(offset>=data.length){controller.close();return}
       const part=atob(data.slice(offset,offset+chunk));offset+=chunk;
       const bytes=new Uint8Array(part.length);for(let i=0;i<part.length;i++)bytes[i]=part.charCodeAt(i);controller.enqueue(bytes);
     }}));
   },
   fflate(){return fflate||(fflate=import(blob('fflate','text/javascript')))}
 };
 if(bypass){document.getElementById('welcome').remove();document.body.classList.remove('starting');document.getElementById('panel').classList.remove('closed')}
}
</script>"""
bundle=re.sub(r'\nexport default (\w+);\s*$',r'\nif(globalThis.HAKONIWA_DIRECT.bypass){\1.boot().catch(error=>{document.getElementById("status").textContent="Could not start. "+error.message;console.error(error)});}else{globalThis.HAKONIWA_DIRECT.resolve({default:\1});}\n',bundle)
assert 'HAKONIWA_DIRECT.resolve' in bundle and 'export default' not in bundle
entry=(launcher/'entry.js').read_text();entry=once(entry,'__TRANSFER_SIZE__',str(len(packed)));entry=once(entry,'__STARTER_SIZE__',str(runtime_bytes))
final=head+'<!--HAKONIWA_START-->\n'+'\n'.join(payload)+setup+'\n<script type="module" onerror="globalThis.HAKONIWA_DIRECT.reject(Error(\'Engine unavailable\'))">\n'+safe(bundle)+'</script>\n<script>\n'+safe(entry)+'</script>\n'+tail
dest=r/'dist/hakoniwa.html';tmp=dest.with_name(dest.name+'.tmp');tmp.write_text(final);os.replace(tmp,dest)
print('Direct HTML',dest.stat().st_size,'bytes',hashlib.sha256(dest.read_bytes()).hexdigest())

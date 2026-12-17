from pathlib import Path
import gzip,json,base64,hashlib
p=Path(__file__).resolve().parent
out=p.parent/'outputs'
out.mkdir(exist_ok=True)
files=json.loads(gzip.decompress((p/'vault.gz').read_bytes()))['files']
d={f['path']:f['text'] for f in json.load(open(p/'docs.json'))}
patch={i:d[f['path']] for i,f in enumerate(files) if d[f['path']]!=f['text']}
assert len(files)==len(d)==1298
for i,f in enumerate(files):assert patch.get(i,f['text'])==d[f['path']]
def enc(buf):return base64.b64encode(buf).decode()
s=(p/'frame.html').read_text().replace('__STYLE__',(p/'skins.css').read_text()+(p/'reading.css').read_text()+(p/'appearance.css').read_text()).replace('__SCRIPT__',(p/'ui.js').read_text()+(p/'article.js').read_text()+(p/'reader.js').read_text()+(p/'journey.js').read_text()+(p/'features.js').read_text()+(p/'sim.js').read_text()+(p/'render.js').read_text()+(p/'drag.js').read_text()+(p/'appearance.js').read_text()+(p/'views.js').read_text()+(p/'map.js').read_text())
for a,k in [('XY','xy'),('EDGES','edges')]:
 s=s.replace('__'+a+'__',json.dumps([list(map(float if a=='XY' else int,x.split())) for x in (p/k).read_text().splitlines()[int(a=='EDGES'):]]))
for a in ['atlas','orbit','labels']:s=s.replace('__'+a.upper()+'__',(p/(a+'.json')).read_text())
for a,k in [('ENGINE','engine.wasm'),('MOTION','motion.wasm'),('PHYSICS','physics.wasm'),('VAULT','vault.gz')]:s=s.replace('__'+a+'__',enc((p/k).read_bytes()))
s=s.replace('__RAW__',enc(gzip.compress(json.dumps(patch,ensure_ascii=False).encode(),mtime=0))).replace('__PROV__',enc(gzip.compress((p/'provenance.json').read_bytes(),mtime=0)))
for m in ['pulse','atlas','orbit']:(out/(m.title()+'.html')).write_text(s.replace('__INITIAL__',m))

# A single self-contained document serves all three maps on GitHub Pages.
site = p.parent / 'docs'
site.mkdir(exist_ok=True)
(site / 'index.html').write_bytes((out / 'Pulse.html').read_bytes())

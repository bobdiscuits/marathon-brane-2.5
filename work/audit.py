"""Verify public records against locally archived Karnemir Markdown, without network or edits to the vault."""
from pathlib import Path
from collections import Counter
from zipfile import ZipFile
import json, re, hashlib, os

here = Path(__file__).resolve().parent
vault = Path(os.environ.get("VAULT_PATH", Path.home() / "V2.0 Marathon Brane"))
site = Path(os.environ.get("SITE_PATH", Path.home() / "marathon-brane-site"))
def sha(data):
    return hashlib.sha256(data).hexdigest()
def field(body, name):
    return re.search(fr'^{name}: (.*)$', body, re.M)[1]
def display(body):
    # Reproduce the vault's Leela display policy without running vault code.
    output = []
    for line in body.split('\n'):
        if re.fullmatch(r'\s*!\[[^\]]*\]\(https?://\S+\)\s*',line):
            line='▣ *screenshot (hotlink not embedded)*'
        elif re.fullmatch(r'\s*\[\s*\]\(https?://\S+\)\s*',line):
            continue
        elif re.fullmatch(r'\s*\[\s*(?:Next|Prev(?:ious)?|Back)\s*\]\(https?://marathon\.karnemir\.com/\S+\)\s*',line,re.I):
            continue
        output.append(line)
    text='\n'.join(output)
    for char in '*-~[]':
        text=text.replace('\\'+char,char)
    return re.sub(r'\n{3,}', '\n\n',text).strip()

docs_file = here / 'docs.json'
rows = json.loads(docs_file.read_bytes())
docs = {x['path']:x['text'] for x in rows}
assert len(docs)==len(rows)
archive=site/'quartz/static/marathon-brane-vault.zip'
with ZipFile(archive) as z:
    markdown={p.split('/',1)[1]:z.read(p).decode('utf8') for p in z.namelist() if p.endswith('.md')}
    assert markdown==docs
for folder in (vault,site/'content'):
    assert {str(f.relative_to(folder)) for name in ('Leela','Mirror') for f in (folder/name).rglob('*.md')}=={p for p in docs if p.startswith(('Leela/','Mirror/'))}
    for path,text in docs.items():
        assert (folder/path).read_bytes()==text.encode('utf8'), (folder,path)
index={rec['id']:rec for rec in json.loads((vault/'_index/volumes.json').read_bytes())}
volumes={}
anchor_re=re.compile(r'\]\((https://marathon\.karnemir\.com/[^)]*)\)')
mirrors={k:v for k,v in docs.items() if k.startswith('Mirror/')}
dates=set()
for path,text in mirrors.items():
    dates.add(field(text,'captured_at'))
    lines=text.split('\n')
    headings=[i for i,line in enumerate(lines) if re.match(r'^###(?:\s|$)',line)]
    for i,start in enumerate(headings):
        end=(headings+[len(lines)])[i+1]
        url=None
        for number in range(start+1,end):
            s=lines[number].strip()
            match=anchor_re.search(s)
            if match and url is None:
                url=match[1]
            if not s or s in ('[',']') or s.startswith(('![','](')) or (s.startswith('[') and '](' in s) or match:
                continue
            title=s
            break
        else:
            raise ValueError(f'No title for {path} #{i}')
        url=url or 'https://marathon.karnemir.com/'+path[7:-3]
        a=number+1
        b=end
        while a<b and not lines[a].strip(): a+=1
        while b>a and not lines[b-1].strip(): b-=1
        exact='\n'.join(lines[a:b])
        vid=f'{path[7:]}::{i}'
        v=index[vid]
        assert (title,url,exact.strip())==(v['title'],v['source_url'],v['body']), vid
        volumes[vid]=dict(title=title,url=url,mirror=path,start=a+1,end=b,body=exact,heading=start+1,titleLine=number+1)
assert set(volumes)==set(index)
assert dates=={'2026-06-22'}
provenance={}
used=set()
for path,text in docs.items():
    if not path.startswith('Leela/') or field(text,'type')!='leela':
        continue
    vid=field(text,'volume-id')
    assert vid not in used
    used.add(vid)
    record=volumes[vid]
    url=field(text,'source_url')
    assert url==record['url'] and record['body'],vid
    assert '[['+record['mirror'][:-3]+'|' in text and ']('+url+')' in text,path
    title,body=text.split('\n---\n\n# ',1)[1].split('\n\n',1)
    body=body.split('\n\n---\n*— everything above',1)[0]
    assert title==record['title'],(title,record['title'])
    source=record['body']
    status='exact' if body==source else ('display' if body==display(source.strip()) else 'different')
    if status=='different': print('different',path,repr(body[:32]),repr(display(source)[:32]))
    provenance[path]={k:record[k] for k in ('mirror','start','end','url','titleLine')}
    provenance[path].update(status=status,sha256=sha(source.encode()))
statuses=Counter(r['status'] for r in provenance.values())
print('statuses',statuses)
print('dates',dates)
print('bodyless',sum(not v['body'] for v in volumes.values()))
print('nonempty missing',len([v for i,v in volumes.items() if v['body'] and i not in used]))
print('urls',len(set(v['url'] for v in provenance.values())), 'anchors', sum('#' in v['url'] for v in provenance.values()))
print('title url omitted',sum(not v['url'] for v in provenance.values()))
print('source leading/trailing whitespace',sum(v['body']!=v['body'].strip() for v in volumes.values()))
for k,v in provenance.items():
    if k.endswith(('2362-d.md','Somewhere in the heavens... they are waiting..md','Personal Log- Pike III, U..md','Greivance- Staff Hazards.md','Corrections and Additions.md')):
        print(k,v)
assert not statuses['different']
(here/'provenance.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n')

# Fail closed if the starter UI's cited lines cease to match the original.
cases=[
('Public Access Terminal 2362-d.md',[(53,96)]),
('Somewhere in the heavens... they are waiting..md',[(27,30),(37,40)]),
('Personal Log- Pike III, U..md',[(22,3650),(44,3672),(52,3680),(92,3720),(112,3740)]),
('Greivance- Staff Hazards.md',[(38,98)]),
('Corrections and Additions.md',[(30,130)]),('Greivance- Safety and Behavior.md',[(30,50)]),('Greivance- Uncertain.md',[(30,170)])]
for name,pairs in cases:
    [[path,row]]=[(path,row) for path,row in provenance.items() if path.endswith('/'+name)]
    for leela,mirror in pairs:
        lt=docs[path].split('\n')[leela-1]
        mt=docs[row['mirror']].split('\n')[mirror-1]
        assert row['start']<=mirror<=row['end'] and lt.strip() and lt.strip()==display(mt), (path,leela,mirror)
print('Starter evidence verified',sum(len(pairs) for _,pairs in cases))

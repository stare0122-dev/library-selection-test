import csv,io,re,json,collections,urllib.parse,urllib.request
from playwright.sync_api import sync_playwright
base='https://www.data4library.kr'
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
end=datetime.now(ZoneInfo('Asia/Seoul')).date().replace(day=1)
months=[]
for _ in range(3):
    end=(end-timedelta(days=1)).replace(day=1)
    months.insert(0,(end.year,end.month))
complete=collections.Counter()
totals=collections.defaultdict(collections.Counter)
with sync_playwright() as p:
    browser=p.chromium.launch()
    for lib in ['안동시립웅부도서관','안동시립중앙도서관','안동시립어린이도서관']:
        page=browser.new_page(accept_downloads=True)
        page.goto(base+'/openDataL',wait_until='domcontentloaded',timeout=60000)
        search=page.locator('input[name="search"],input[id="search"],input[placeholder="search"]').filter(visible=True).first
        search.fill(lib)
        page.get_by_role('button',name='검색',exact=True).filter(visible=True).first.click()
        page.get_by_text(lib+' 장서/대출 데이터',exact=True).filter(visible=True).first.click(timeout=30000)
        page.locator('a.download_link[data-url]').first.wait_for(timeout=30000)
        data={}
        for link in page.locator('a.download_link[data-url]').filter(visible=True).all():
            info=link.evaluate(r"""el=>{for(let n=el,i=0;n&&i<7;n=n.parentElement,i++){let m=[...(n.innerText||'').matchAll(/([0-9]{4})년\s*([0-9]{1,2})월/g)];if(m.length===1)return [Number(m[0][1]),Number(m[0][2]),el.getAttribute('data-url'),el.getAttribute('data-addauthyn')];if(m.length>1)break;}return null;}""")
            if not info or tuple(info[:2]) not in months or tuple(info[:2]) in data: continue
            if info[3]!='N': raise RuntimeError('AUTH_REQUIRED')
            url=urllib.parse.urljoin(base,info[2])
            if urllib.parse.urlsplit(url).hostname!='www.data4library.kr': raise RuntimeError('HOST')
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=120) as res: raw=res.read(40000001)
            if len(raw)>40000000: raise RuntimeError('SIZE')
            for enc in ['utf-8-sig','cp949','euc-kr']:
                try: s=raw.decode(enc);break
                except UnicodeError: continue
            else: raise RuntimeError('ENCODING')
            reader=csv.DictReader(io.StringIO(s));reader.fieldnames=[x.strip() for x in reader.fieldnames]
            kdc=next((x for x in ['주제분류번호','분류번호','KDC'] if x in reader.fieldnames),None)
            if not kdc or not {'ISBN','도서명','대출건수','도서권수'}<=set(reader.fieldnames): raise RuntimeError('SCHEMA')
            agg=collections.Counter(); rows=0
            for x in reader:
                rows+=1
                k=(x[kdc] or '').strip(); m=re.match(r'^([0-9]{2})[0-9](?:\.|$)',k)
                code=m[1]+'0' if m else 'unknown'
                key=(x['ISBN'].strip(),x['도서명'].strip(),x.get('권','').strip(),k,code)
                agg[key]+=int(x['대출건수'])
            data[tuple(info[:2])]=agg
        for old,new in zip(months,months[1:]):
            if old not in data or new not in data: print('MISSING_MONTH',lib,old,new,flush=True);continue
            a,b=data[old],data[new]; pos=collections.Counter(); neg=collections.Counter(); added=collections.Counter(); removed=collections.Counter()
            for k in a.keys()|b.keys():
                if k not in a: added[k[-1]]+=b[k];continue
                if k not in b: removed[k[-1]]+=a[k];continue
                d=b[k]-a[k]
                if d>=0: pos[k[-1]]+=d
                else: neg[k[-1]]+=-d
            totals[new].update(pos);complete[new]+=1
        page.close()
    browser.close()

for date in reversed(months[1:]):
    if complete[date]!=3:continue
    path=Path('feeds/group-loans.json')
    month='%04d-%02d'%date
    if path.exists() and json.loads(path.read_text())['period']>=month:break
    counts=[totals[date][f'{i*10:03}'] for i in range(100)]
    if not sum(counts):raise ValueError('empty difference')
    path.write_text(json.dumps(dict(verified=True,source='정보나루 안동 3관 양수 차분 추정',period=month,counts=counts),ensure_ascii=False))
    break
else:raise ValueError('missing comparison period')

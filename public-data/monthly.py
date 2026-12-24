"""Verified monthly public ISBN ranks, National Library of Korea data4library.kr."""
import os,runpy,json,datetime as dt,time,urllib.parse,urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo
NoRedirect=runpy.run_path('public-data/refresh-authors.py')['NoRedirect']
today=dt.datetime.now(ZoneInfo('Asia/Seoul')).date()
end=today.replace(day=1)-dt.timedelta(days=1)
month=end.strftime('%Y-%m')
dest=Path('feeds/public-ranks.json')
if dest.exists() and all(x['month']==month for x in json.loads(dest.read_text())):
    raise SystemExit(0)
def collect(area,k):
    params=dict(authKey=os.environ['D4'],format='xml',startDt=month+'-01',endDt=end.isoformat(),pageNo=1,pageSize=100,kdc=k)
    if area=='andong':params.update(region='37',dtl_region='37040')
    url='https://data4library.kr/api/loanItemSrch?'+urllib.parse.urlencode(params)
    with urllib.request.build_opener(NoRedirect).open(url,timeout=45) as response:
        root=ET.fromstring(response.read(8000000))
    for field in ['startDt','endDt','region','dtl_region']:
        if field in params and root.findtext('.//'+field)!=params[field]:raise ValueError('scope')
    rows=[]
    for doc in root.findall('.//docs/doc'):
        if not doc.findtext('class_no','').strip().startswith(k):raise ValueError('class')
        s=doc.findtext('isbn13','').strip()
        n=doc.findtext('ranking','').strip()
        if len(s)==13 and s.startswith(('978','979')) and s.isdigit() and sum(int(c)*(1+2*(i%2)) for i,c in enumerate(s))%10==0 and n.isdigit() and 1<=int(n)<=100:
            rows.append(dict(isbn=s,rank=int(n)))
    if not rows:raise ValueError('empty')
    return dict(month=month,source=area,kdc=k,verified=True,classificationVerified=True,rows=rows,
        attribution='국립중앙도서관 도서관 정보나루',sourceUrl='https://data4library.kr/loanDataL',retrievedAt=today.isoformat())
data=[]
for area in ['national','andong']:
    for k in '0123456789':
        for attempt in range(3):
            try:
                data.append(collect(area,k))
                break
            except Exception as e:
                reason=str(e) if type(e) is ValueError and str(e) in ('scope','class','empty') else type(e).__name__
                print(f"::warning::{area} KDC {k}00 {reason}",flush=True)
                if not isinstance(e,(OSError,ET.ParseError)) or attempt==2:
                    raise SystemExit('Incomplete rank coverage') from None
                time.sleep(5*(attempt+1))
        time.sleep(2)
dest.write_text(json.dumps(data,ensure_ascii=False))

import datetime as dt,json,os,time,urllib.request,urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

def collect(end,key):
    month=end.strftime('%Y-%m')
    args=dict(authKey=key,startDt=month+'-01',endDt=end.isoformat(),pageNo=1,pageSize=200,format='xml')
    url='https://data4library.kr/api/loanItemSrch?'+urllib.parse.urlencode(args)
    with urllib.request.build_opener(NoRedirect).open(url,timeout=40) as r:
        root=ET.fromstring(r.read(2000000))
    if any(root.findtext('.//'+k)!=args[k] for k in ['startDt','endDt']):raise ValueError('period')
    docs=root.findall('.//docs/doc')
    if len(docs)!=200:raise ValueError('incomplete')
    rows=[dict(rank=i+1,author=d.findtext('authors',''),isbn=d.findtext('isbn13','')) for i,d in enumerate(docs)]
    if any(not r['author'] for r in rows):raise ValueError('missing author')
    return dict(month=month,source='national',complete=True,rows=rows)

if __name__=='__main__':
    path=Path('feeds/author-loans.json')
    old={x['month']:x for x in json.loads(path.read_text())} if path.exists() else {}
    end=dt.datetime.now(ZoneInfo('Asia/Seoul')).date().replace(day=1)
    data=[]
    for _ in range(3):
        end=end.replace(day=1)-dt.timedelta(days=1)
        month=end.strftime('%Y-%m')
        if month not in old:
            try:old[month]=collect(end,os.environ['D4'])
            except Exception as e:raise SystemExit(type(e).__name__) from None
            time.sleep(1)
        data.append(old[month])
    path.write_text(json.dumps(data,ensure_ascii=False))

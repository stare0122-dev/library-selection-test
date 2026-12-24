"""Collect only ISBN identifiers from official download controls. No raw workbooks leave the job."""
import json,re,tempfile,runpy
from pathlib import Path
from urllib.parse import urlsplit
from openpyxl import load_workbook
isbn13=runpy.run_path(str(Path(__file__).with_name('official-isbns.py')))['isbn13']
sources=[
 ('국립어린이청소년도서관 추천','https://www.nlcy.go.kr/NLCY/contents/C10600000000.do?page=1&schBdcode=_nlcy_normal0804',r'목록다운로드','recommend'),
 ('어린이도서연구회 추천','https://www.childbook.org/news/news_list.html?b_no=158&mode=VIEW_FORM',r'누적목록','recommend'),
 ('국립어린이청소년도서관 수상작','https://www.nlcy.go.kr/NLCY/contents/C10501000000.do',r'수상작.*(다운로드|내려받기)','recommend'),
 ('간행물윤리위원회 청소년유해간행물','https://e.kpipa.or.kr/kpec/deliberation/kpec_teenHfList.do?board_id=85',r'엑셀|xlsx','designation'),
 ('성평등가족부 청소년유해매체물 간행물','https://www.mogef.go.kr/sp/yth/sp_yth_s001.do?mid=gnr111',r'청소년유해매체물.*간행물.*xlsx','designation')]
def parse(path,kind):
    found=set()
    book=load_workbook(path,read_only=True,data_only=True)
    for sheet in book:
        cols=[];cancel=None;decision=None
        for row in sheet.values:
            if not cols:
                headers=[re.sub(r'[\s()-]','',str(v)).upper() for v in row]
                cols=[i for i,h in enumerate(headers) if h in ('ISBN','ISBN13','ISBN10')]
                if '취소여부' in headers:cancel=headers.index('취소여부')
                if '심의구분' in headers:decision=headers.index('심의구분')
                continue
            if kind=='designation':
                if cancel is not None and row[cancel] not in (None,'N','미취소','아니오'):continue
                if decision is not None and row[decision] not in ('청소년유해간행물','유해간행물'):continue
                if cancel is None and decision is None:continue
            for i in cols:
                for s in re.split(r'[,;/\n]',str(row[i])):
                    code=isbn13(s)
                    if code:found.add(code)
    book.close()
    return found

def refresh():
    from playwright.sync_api import sync_playwright
    path=Path('feeds/official-feed.json')
    data=json.loads(path.read_text()) if path.exists() else {}
    failed=[]
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
        browser=pw.chromium.launch()
        for name,url,pattern,kind in sources:
            page=browser.new_page(accept_downloads=True)
            try:
                page.goto(url,wait_until='domcontentloaded',timeout=40000)
                if urlsplit(page.url).hostname!=urlsplit(url).hostname:raise ValueError('host')
                nodes=page.locator('a,button')
                labels=nodes.evaluate_all("""es=>es.map(e=>[e.innerText,e.title,e.querySelector('img')?.alt].join(' '))""")
                ids=set()
                for i,label in enumerate(labels):
                    if not re.search(pattern,re.sub(r'\s','',label),re.I):continue
                    with page.expect_download(timeout=20000) as event:nodes.nth(i).click(timeout=8000)
                    download=event.value
                    if urlsplit(download.url).hostname!=urlsplit(url).hostname:raise ValueError('download host')
                    file=Path(tmp)/'source.xlsx'
                    download.save_as(file)
                    if file.stat().st_size>32000000:raise ValueError('size')
                    ids.update(parse(file,kind))
                if not ids:raise ValueError('no verified ISBNs')
                if kind=='recommend':ids.update(data.get(name,{}).get('ids',[]))
                data[name]=dict(kind=kind,url=url,ids=sorted(ids))
                print(name,len(ids))
            except Exception as e:
                failed.append(name);print(f"::warning::{name} {type(e).__name__}")
            finally:page.close()
        browser.close()
    if data:path.write_text(json.dumps(data,ensure_ascii=False))
    if failed:raise SystemExit('incomplete official coverage')
if __name__=='__main__':refresh()

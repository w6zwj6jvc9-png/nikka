"""日果の配信データを検査し、検査済みの一件だけを公開順に追加する。"""
import argparse
import datetime as dt
import hashlib
import json
import re
import subprocess
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
JST = dt.timezone(dt.timedelta(hours=9))
FILES = ['articles', 'weekly', 'schedule']


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def load():
    return [read(ROOT / 'data' / (name + '.json')) for name in FILES]


def weekly_offset(w, i):
    if i == 0:
        return w['firstDay'] - 1
    return w.get('secondDay', w['firstDay'] + 7) - 1 + 7 * (i - 1)


def next_date(plan, kind):
    w = plan['weekly']
    offset = len(plan['order']) if kind == 'daily' else weekly_offset(w, len(w['order']))
    return dt.date.fromisoformat(plan['start']) + dt.timedelta(days=offset)


def strings(values):
    for value in values:
        require(isinstance(value, str) and value.strip() and not re.search(r'[<>"\x00-\x08]', value),
                '本文は空欄・HTML・半角二重引用符のないテキストを指定してください')


def url(value):
    strings([value])
    link = urlsplit(value)
    require(link.scheme == 'https' and link.hostname and not link.username, '出典には HTTPS のURLが必要です')


def fields(row, names):
    strings([row[n] for n in names.split()])


def sections(rows, minimum=2):
    require(isinstance(rows, list) and rows, '項目がありません')
    for row in rows:
        require(isinstance(row, list) and len(row) >= minimum, '見出しと本文が必要です')
        strings(row)


def references(entry, count):
    sources = entry['sources']
    sections(sources)
    require(len({row[1] for row in sources}) >= count, '参考資料が不足しています')
    for row in sources:
        url(row[1])


def photo(item, detailed, seen):
    fields(item, 'photo author license')
    name = item['photo']
    require(re.fullmatch(r'[a-zA-Z0-9_-]+', name) and name not in seen, '写真IDの形式または重複を確認してください')
    seen.add(name)
    require(re.fullmatch(r'public domain|by(-sa)?/(2.0|2.5|3.0|4.0)', item['license']), '写真のライセンスを確認してください')
    if detailed:
        fields(item, 'caption source')
        url(item['source'])
    path = ROOT / 'images' / (name + '.jpg')
    require(not path.is_symlink() and path.is_file() and path.stat().st_size <= 2000000, '写真がないか2MBを超えています')
    with path.open('rb') as f:
        require(f.read(3) == bytes.fromhex('ffd8ff'), 'JPEGではありません')
        f.seek(-2, 2)
        require(f.read() == bytes.fromhex('ffd9'), 'JPEGデータが不完全です')


def validate(daily, issues, plan):
    w = plan['weekly']
    for data, order in [(daily, plan['order']), (issues, w['order'])]:
        require(set(data) == set(order) and len(order) == len(data), '公開順に重複または欠落があります')
        require(all(re.fullmatch('[0-9]+', k) for k in order), 'IDは数字のみ使用できます')
    names, latin, photos = set(), set(), set()
    for key, a in daily.items():
        fields(a, 'name latin family origin season')
        for field, seen in [('name', names), ('latin', latin)]:
            value = ' '.join(unicodedata.normalize('NFKC', a[field]).casefold().split())
            require(value not in seen, '既出の名前または学名です')
            seen.add(value)
        for optional in ('seasonLabel', 'authority', 'caption'):
            if optional in a:
                fields(a, optional)
        rich = 'chapters' in a
        require(rich or key in ('01','02','03','04','05','06'), '新規記事には章が必要です')
        references(a, 2 if rich else 1)
        photo(a, rich, photos)
        if not rich:
            sections(a['sections'])
            continue
        fields(a, 'summary')
        require(len(a['chapters']) >= 2, '複数の解説項目が必要です')
        for ch in a['chapters']:
            fields(ch, 'title')
            sections(ch['sections'])
            if 'facts' in ch:
                sections(ch['facts'])
            if 'note' in ch:
                sections([ch['note']])
            for img in ch.get('images', []):
                photo(img, True, photos)
    previous = -1
    for i, k in enumerate(w['order']):
        item = issues[k]
        fields(item, 'title summary')
        references(item, 2)
        sections(item['sections'], 3)
        offset = weekly_offset(w, i)
        require(offset > previous, '特集の日付が前後しています')
        previous = offset
        ids = item['fruits']
        require(len(ids) == len(set(ids)) >= 2 and set(ids) <= set(plan['order'][:offset]),
                '特集には公開前日までに登場した果物を2種類以上指定してください')
    return photos


def version(write):
    sw = ROOT / 'sw.js'
    body = sw.read_text().split('\n', 1)[1]
    digest = hashlib.sha256(body.encode())
    for name in ['index.html','style.css','app.js','manifest.webmanifest','logo.svg','icon180.png','icon192.png','icon512.png'] + ['data/'+k+'.json' for k in FILES]:
        digest.update((ROOT / name).read_bytes())
    line = "const revision='" + digest.hexdigest()[:20] + "'\n"
    if write:
        sw.write_text(line + body)
    require(sw.read_text() == line + body, '配信版が古いため python3 tools/publish.py seal を実行してください')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['status','check','seal','daily','weekly'])
    parser.add_argument('draft', nargs='?', type=Path)
    parser.add_argument('--date', type=dt.date.fromisoformat)
    parser.add_argument('--push', action='store_true')
    args = parser.parse_args()
    data = load()
    daily, weekly, plan = data
    before = validate(*data)
    if args.action in ('daily', 'weekly'):
        version(False)
        require(args.draft and args.date == next_date(plan, args.action), '追加日が次の公開日と一致しません')
        collection, schedule = (daily, plan) if args.action == 'daily' else (weekly, plan['weekly'])
        key = str(max(map(int, collection), default=0) + 1).zfill(2)
        collection[key] = read(args.draft)
        schedule['order'].append(key)
        added = validate(*data) - before
        paths = ['sw.js'] + ['images/'+k+'.jpg' for k in sorted(added)]
        def git(*options):
            return subprocess.check_output(['git', *options], cwd=ROOT, text=True).strip()
        if args.push:
            require(git('branch','--show-current') == 'main' and
                    git('remote','get-url','origin').removesuffix('.git') == 'https://github.com/w6zwj6jvc9-png/nikka',
                    '公開先を確認してください')
            require(not git('status','--porcelain','--untracked-files=no'), '別の変更があります')
            require(all(not git('ls-files','--','images/'+k+'.jpg') for k in added), '画像の上書きは禁止です')
        for name, obj in zip(FILES, data):
            path = 'data/'+name+'.json'
            if read(ROOT / path) != obj:
                (ROOT / path).write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n')
                paths.append(path)
        version(True)
        if args.push:
            git('add','--',*paths)
            git('-c','user.name=Codex','-c','user.email=codex@users.noreply.github.com','commit','-m',
                f'日果 {args.action} {args.date}', '--', *paths)
            git('-c','credential.helper=!gh auth git-credential','push','origin','main')
            print('Published', git('rev-parse','HEAD'))
    else:
        require(not args.push, '単独での送信はできません')
        version(args.action == 'seal')
    print('JST', dt.datetime.now(JST).date(), 'next daily', next_date(plan,'daily'),
          'next weekly', next_date(plan,'weekly'))


if __name__ == '__main__':
    main()

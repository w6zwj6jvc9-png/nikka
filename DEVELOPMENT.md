# 日果 NIKKA

個人向けの果物図鑑。ビルド不要。ローカルではこのディレクトリで `python3 -m http.server 4173 --bind 127.0.0.1` を実行し、http://127.0.0.1:4173/ を開く。ファイルの直接起動には非対応。

## GitHub Pages

1. GitHubリポジトリの main ブランチ直下に index.html、画像・データの各フォルダなど、このディレクトリの中身を配置する。
2. Settings → Pages → Build and deployment → Source で Deploy from a branch を選び、main と /(root) を指定して Save。
3. 公開完了後、Pages に表示された HTTPS URL を開く。iOS・iPadOSではSafariの共有メニューから「ホーム画面に追加」。初回のキャッシュ完了後はオフラインで閲覧できる。参考資料のリンク先はオンライン専用。

## 日刊と週刊の配信

初期6件も写真・目次・参考資料付きの図鑑記事として掲載し、2026年12月16日（日本時間）を第7号とする。公開日は全端末共通。data/schedule.json の start が第1号で、order の順に一日一件を午前0時に追加する。週刊は初回のみ第7号と同時に掲載し、次号は第11号の日、以降は7日間隔。週刊の fruits には特集掲載の前日までに公開される日刊のIDを指定する。端末は時計の日本時間換算により公開日を判定する。配信が遅れた場合は公開済みの最新号を残す。

GitHub Pages は main のルートを配信する。未来の名前や画像は通常画面と検索、個別リンクからは見えない。公開リポジトリ、静的ファイルやブラウザのキャッシュを直接調べれば先の内容も読める。

## 記事の制作と投稿

原稿の作成はChatGPTの定期タスク、検査とGitHubへの追加は tools/publish.py、配信はGitHub Pagesが担う。アプリにAPIキーを入れない。定期タスクとGitHubの接続・権限を維持する。実行枠の不足、資料不足、認証切れで途切れた場合は、未掲載の最初の日付から補う。最新の main を新しい作業ディレクトリに取得し、リポジトリのルートで実行する。

1. `python3 tools/publish.py status` で日本時間の今日と日刊・週刊それぞれの次の掲載日を確認する。
2. 日刊なら data/articles.json の 07、週刊なら data/weekly.json の 01 と同じ構造の単独のJSONオブジェクトをリポジトリ外に作る。IDで囲まない。プレーンテキストで記載し、本文にHTMLや半角二重引用符を入れない。記事や写真の重複、内容と出典の一致、写真の種と利用条件を確認する。写真は新しい英数字IDで images/ に置く。JPEG、2MB以内。画像を差し替えるときも別IDを使う。撮影者・原典URL・ライセンスを明記する。
3. 原稿を確認し、日刊は `python3 tools/publish.py daily /tmp/article.json --date YYYY-MM-DD --push`、週刊は `python3 tools/publish.py weekly /tmp/weekly.json --date YYYY-MM-DD --push`。日付には status が返した次の掲載日を使用する。検査が通るとIDを採番し、公開順と配信版を更新し、対象のファイルだけをコミットして main に送る。--push を省くと手元のみに反映する。予行演習は別コピーで行う。
4. pushに失敗したらリモートの最新状態を確認する。すでに掲載日が埋まっていれば重ねて送らない。競合時は最新の main から再度検査する。強制pushは使わない。Pagesのデプロイ結果を確認する。配信完了まで時間がかかることがある。

日刊は summary、chapters、各章内の title と sections（見出し、本文、追加段落の配列）を使う。facts は項目名と値、note は見出しと補足、images は photo、caption、author、license、source を含む。sources は２件以上、各要素は資料名とURL、任意の説明。週刊の sections は切り口、見出し、本文段落。定期タスクの設定と通知はChatGPT側で管理する。

## アプリの更新と検証

アプリ本体やデータを手で変更した後は `python3 tools/publish.py seal` で配信版を再計算し、sw.jsも含めて反映する。サービスワーカーは画面とデータを一緒に切り替え、写真は次回以降に追加分だけ取得する。起動時、画面復帰時、オンライン復帰時と表示中30分ごとに更新を確認する。通信環境、端末の空き容量、OSのバックグラウンド制限によって反映に時間がかかる。お気に入りと閲覧履歴は端末のブラウザ内に保持する。

- `python3 tools/publish.py check` で配信データとキャッシュ版を照合する。
- `python3 -B tests/publishing.py` で投稿前検査をテストする。
- Python版Playwrightと /usr/bin/chromium のあるLinux環境で `python3 tests/check.py` を実行。4173番ポートと一時コピーを使用する。iOSのホーム画面追加と標準共有は実機で確認する。

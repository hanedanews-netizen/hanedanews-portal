# 議事録サイトの統合配信
- 正式公開先は https://hanedanews.com/gijiroku/ 。本番配信は portal の GitHub Pages に一本化する。
- 既存の議事録プログラム・公式原本データの管理元は hanedanews-netizen/gijiroku の main。公開ファイルだけをビルド時にコピーする。
- ポータル main の変更時、手動実行時、10分間隔の定期実行時に版を照合。GitHub Actions のスケジュールは遅延する場合がある。更新なしは配信しない。
- 既存ポータルの CNAME、その他の公開ページ、既存の事務局用認証案内を維持。旧議事録案内の重複公開はなくす。
- /gijiroku/release.json は公開した両方の Git コミットとファイル件数を示す。
- 公開元リポジトリのファイルを実行せず、公開用の自治体コード別ディレクトリ・assets・update-demo・index.html のみ取り込む。業務用・内部試験データの公開禁止を引き続き適用する。
- GitHub Pages の Source を GitHub Actions に設定して利用する。独自ドメインは変更しない。
- 旧 GitHub Pages URL の停止は独自ドメインで閲覧・検索・更新体験の実動作確認後に限る。ソースリポジトリの公開・非公開設定には触れない。

## 2026-12-24: 表示共通部品 v1.0.0
議事録側 main `069fcc4f3d4ab62d45e3de2b61e1c0f873ca2afc` の共通描画部品を配信する。検索・原本データ・既存公開範囲は変更しない。

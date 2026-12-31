# デイサービスのアプリ（試作）

デイサービスの実績の記録から請求までを画面で試すアプリ。React ＋ TypeScript ＋ Vite ＋ Tailwind CSS ＋ shadcn/ui。このファイルは、AI が起動・修正するときの手順と決まり。

## 準備
使う人はパソコンに詳しくないことがある。足りないものは、AI が確かめて、使う人の了承を得てから入れる。

1. **このリポジトリ**：まだ手元になければ取り出す。Git があれば `git clone https://github.com/binns2011/web_day_service_demo.git`。なければ `https://github.com/binns2011/web_day_service_demo/archive/refs/heads/master.zip` をダウンロードして展開する。GitHub のアカウントは要らない。
2. **Node.js 22.13 以上**（npm も一緒に入る）：`node -v` で確かめる。ない・古いときは、LTS 版を入れる。
   - Windows：`winget install OpenJS.NodeJS.LTS`
   - Mac：Homebrew があれば `brew install node`
   - どちらも、https://nodejs.org/ のインストーラーでもよい
   - 入れたあとに `node` が見つからなければ、ターミナル（AI のツールも）を開き直す。
3. **部品**：下の「起動」の `npm ci` で入る（このときはインターネットが要る）。

データベース（SQLite）は Node.js に入っているので、別に入れない。環境変数や API キーの設定もない。

うまくいかないとき：
- Windows の PowerShell で `npm` が「スクリプトの実行が無効」と止まる：`npm.cmd ci`・`npm.cmd start` のように `npm.cmd` を使う（実行ポリシーは変えない）。
- スマホから開けない：パソコンと同じ Wi-Fi かを確かめる。Windows のファイアウォールの確認が出たら、使う人に、プライベートネットワークだけを許可してもらう。
- ポート 8010 が使われている：環境変数 `PORT` で変える。

## 起動
このリポジトリの一番上のフォルダーで動かす。

1. `npm ci`
2. `npm start`（型の確認とビルドのあと、サーバーが動き続ける。バックグラウンドで動かす）
3. `http://localhost:8010/` を開く。スマホで開くアドレス（同じ Wi-Fi の中）も、起動したときに出る

- ポートを変えるとき：環境変数 `PORT`。
- 止める：Ctrl+C。記録を空からやり直す：止めてから `build/sync.db` を消す。
- ビルドだけ：`npm run build`。`build/demo/index.html` は、サーバーなしでダブルクリックでも開ける（記録はそのブラウザーの中だけ）。

## 直したあと
`npm run build` を通し、ページを読み込み直して、画面で確かめる。画面のソースを直しただけなら、サーバーの起動し直しは要らない。自動のテストはない。

## ファイル
| 場所 | 中身 |
|---|---|
| `home/index.html` | 入口のページ |
| `index.html`・`src/pages/index*.tsx` | 実績の記録（スマホ・パソコン） |
| `changes.html`・`src/pages/changes.tsx` | 変更点（見るだけ） |
| `edit.html`・`src/pages/edit.tsx` | 実績の編集 |
| `invoice.html`・`src/pages/invoice.tsx` | 利用者への請求 |
| `bill.html`・`src/pages/bill.tsx` | 国保連への請求 |
| `src/lib/records.ts` | 利用者（`USERS`）・予定・記録の処理。見本の記録もここ |
| `src/lib/money.ts` | 見本の金額 |
| `src/lib/oplog.ts` | 「実績の編集」の履歴と「元に戻す」 |
| `src/lib/sync.ts`・`tools/server.mjs` | 端末の間の同期（SQLite） |
| `src/components` | 共通の部品（`ui` は shadcn/ui） |
| `src/index.css` | 色と文字の大きさ |
| `tools/build.mjs` | 画面を1枚ずつの HTML にして `build/demo` に出す |

- 画面を足すとき：`<名前>.html` と `src/pages/<名前>.tsx` を作り、`tools/build.mjs` の画面の名前と `home/index.html` のリンクに足す。
- `USERS` や記録の形を変えたら、`records.ts` の `STORE` の番号を上げる（上げないと、ブラウザーに残った古い記録が読まれる）。
- `src/components`・`src/lib`・`src/index.css` は5画面で共通。変えたら、ほかの画面も確かめる。

## 今の状態
- 利用者・予定・記録・金額は、すべて架空。金額は固定の見本で、記録を変えても変わらない。介護報酬の計算と、国保連に出す CSV の作成は、まだない。
- 記録の項目は、休み・追加・5項目（午前・午後・迎え・入浴・送り）のある／なし・メモ。予定どおりの人は、何も記録しない。

## 必ず守ること
- 本物の利用者の情報（氏名・被保険者番号・実績・CSV）を入れない。Git にも入れない。
- サーバーにはログインがなく、通信も暗号化していない。同じ Wi-Fi の中だけで使い、インターネットに公開しない。

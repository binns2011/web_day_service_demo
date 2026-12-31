// 画面を、それぞれ1枚の HTML（JavaScript と CSS を中に入れたもの）にして build/web に書き出す。
// サーバーなしで、ファイルをダブルクリックして開けるようにするため。
// そのあと、入口のページ（home）と画面を build/demo にまとめる（このフォルダーごと持ち運ぶ）。
import fs from "node:fs"
import path from "node:path"
import { build } from "vite"

const root = path.resolve(import.meta.dirname, "..")
const web = path.join(root, "build", "web")
const demo = path.join(root, "build", "demo")
const fresh = (dir) => { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }) }

process.chdir(root)
fresh(web)
for (const name of ["index", "changes", "edit", "bill", "invoice"]) {
  const result = await build({
    logLevel: "warn",
    build: { write: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER, rollupOptions: { input: path.join(root, name + ".html") } },
  })
  const output = (Array.isArray(result) ? result[0] : result).output
  const js = output.filter((o) => o.type === "chunk")
  const css = output.filter((o) => o.type === "asset" && o.fileName.endsWith(".css"))
  const page = output.find((o) => o.type === "asset" && o.fileName === name + ".html")
  const other = output.filter((o) => o !== page && !js.includes(o) && !css.includes(o))
  if (!page || js.length !== 1 || other.length) throw new Error(`${name}: 1枚にまとめられない（${output.map((o) => o.fileName)}）`)
  const style = css.map((o) => String(o.source)).join("\n").replaceAll("</style", "<\\/style")
  const code = js[0].code.replaceAll("</script", "<\\/script")
  const html = String(page.source)
    .replace(/\s*<script type="module"[^>]*><\/script>/g, "")
    .replace(/\s*<link rel="(stylesheet|modulepreload)"[^>]*>/g, "")
    .replace("</head>", () => `<style>${style}</style>\n</head>`)
    .replace("</body>", () => `<script type="module">${code}</script>\n</body>`)
  fs.writeFileSync(path.join(web, name + ".html"), html)
}

fresh(demo)
fs.cpSync(web, path.join(demo, "visit_memo"), { recursive: true })
const top = fs.readFileSync(path.join(root, "home", "index.html"), "utf8")
fs.writeFileSync(path.join(demo, "index.html"), top.replaceAll('href="../', 'href="visit_memo/'))
console.log("書き出しました: " + path.join(demo, "index.html"))

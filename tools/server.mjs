// 試作を端末の間で同期して見せるための、小さいサーバー（使い捨て。本番の設計ではない）。
// build/demo をそのまま配り、記録を SQLite（build/sync.db）に預かる。
// 預かる単位は「所」＝まとまり（recs・memos など）とキー（1人の1日など）。変わった所だけを受け取り、ほかの端末に知らせる。
// 起動：npm run serve（ポートを変えるときは PORT=8011 npm run serve）。同じ Wi-Fi の中だけで使う。
// ログには、所の数と番号だけを出す（氏名・メモの中身は出さない）。
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { DatabaseSync } from "node:sqlite"

const build = path.resolve(import.meta.dirname, "..", "build")
const demo = path.join(build, "demo")
const port = Number(process.env.PORT || 8010)
const SECS = ["recs", "adds", "memos", "checked", "bills", "when", "start"]
const LIMIT = 1024 * 1024

fs.mkdirSync(build, { recursive: true })
const db = new DatabaseSync(path.join(build, "sync.db"))
db.exec(`
  CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cells(store TEXT NOT NULL, sec TEXT NOT NULL, k TEXT NOT NULL, v TEXT, rev INTEGER NOT NULL, PRIMARY KEY(store, sec, k));
`)
const meta = (key) => db.prepare("SELECT value FROM meta WHERE key=?").get(key)?.value
const setMeta = db.prepare("INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
// epoch＝この DB のしるし。DB を消して作り直したら変わり、画面は記録を読み直す。rev＝変更の通し番号
if (!meta("epoch")) setMeta.run("epoch", randomUUID())
const epoch = meta("epoch")
let rev = Number(meta("rev") || 0)
const put = db.prepare("INSERT INTO cells(store,sec,k,v,rev) VALUES(?,?,?,?,?) ON CONFLICT(store,sec,k) DO UPDATE SET v=excluded.v, rev=excluded.rev")
const all = db.prepare("SELECT sec,k,v FROM cells WHERE store=? AND v IS NOT NULL")
const since = db.prepare("SELECT sec,k,v FROM cells WHERE store=? AND rev>?")
const cells = (rows) => rows.map((r) => [r.sec, r.k, r.v === null ? null : JSON.parse(r.v)])

/** 変わった所を、まとめて1回で預かる（v が null＝消えた） */
function patch(store, list) {
  db.exec("BEGIN")
  try {
    rev++
    for (const [sec, k, v] of list) put.run(store, sec, k, v === null ? null : JSON.stringify(v), rev)
    setMeta.run("rev", String(rev))
    db.exec("COMMIT")
  } catch (e) { db.exec("ROLLBACK"); rev = Number(meta("rev") || 0); throw e }
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" }
const listeners = new Set()
const json = (res, code, body) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)) }
const okStore = (s) => typeof s === "string" && /^[\w-]{1,40}$/.test(s)
const okCell = (c) => Array.isArray(c) && c.length === 3 && SECS.includes(c[0]) && typeof c[1] === "string" && c[1].length <= 80
const stamp = () => new Date().toTimeString().slice(0, 8)

function readBody(req) {
  return new Promise((done, fail) => {
    let size = 0
    const parts = []
    req.on("data", (b) => { size += b.length; if (size > LIMIT) { fail(new Error("too large")); req.destroy() } else parts.push(b) })
    req.on("end", () => { try { done(JSON.parse(Buffer.concat(parts).toString("utf8"))) } catch { fail(new Error("bad json")) } })
    req.on("error", fail)
  })
}

async function api(req, res, url) {
  const store = url.searchParams.get("store")
  if (url.pathname === "/api/state" && req.method === "GET") {
    if (!okStore(store)) return json(res, 400, { error: "store" })
    return json(res, 200, { app: "visit_memo", epoch, rev, cells: cells(all.all(store)) })
  }
  if (url.pathname === "/api/changes" && req.method === "GET") {
    if (!okStore(store)) return json(res, 400, { error: "store" })
    return json(res, 200, { app: "visit_memo", epoch, rev, cells: cells(since.all(store, Number(url.searchParams.get("since")) || 0)) })
  }
  if (url.pathname === "/api/patch" && req.method === "POST") {
    const body = await readBody(req)
    if (!okStore(body?.store) || !Array.isArray(body.cells) || !body.cells.every(okCell)) return json(res, 400, { error: "cells" })
    if (body.cells.length) {
      patch(body.store, body.cells)
      console.log(`${stamp()} 預かった：${body.cells.length} 所（番号 ${rev}）`)
      for (const l of listeners) if (l.store === body.store) l.res.write(`data: ${rev}\n\n`)
    }
    return json(res, 200, { app: "visit_memo", epoch, rev })
  }
  if (url.pathname === "/api/events" && req.method === "GET") {
    if (!okStore(store)) return json(res, 400, { error: "store" })
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" })
    res.write("retry: 2000\n\n")
    const l = { store, res }
    listeners.add(l)
    req.on("close", () => listeners.delete(l))
    return
  }
  json(res, 404, { error: "not found" })
}

function file(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end() }
  let p
  try { p = decodeURIComponent(url.pathname) } catch { res.writeHead(400); return res.end() }
  if (p.endsWith("/")) p += "index.html"
  const full = path.join(demo, p)
  if (!full.startsWith(demo + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); return res.end("ありません") }
  // 出し直した画面がすぐ出るように、ブラウザーに覚えさせない
  res.writeHead(200, { "content-type": TYPES[path.extname(full)] || "application/octet-stream", "cache-control": "no-store" })
  if (req.method === "HEAD") return res.end()
  fs.createReadStream(full).pipe(res)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://x")
  if (!url.pathname.startsWith("/api/")) return file(req, res, url)
  api(req, res, url).catch((e) => {
    console.error(`${stamp()} エラー：${req.method} ${url.pathname}（${e?.message || "?"}）`)
    if (!res.headersSent) json(res, 500, { error: "server" })
  })
})
// つながったままの端末に、ときどき空の行を送る（途中で切られないように）
setInterval(() => { for (const l of listeners) l.res.write(": \n\n") }, 25000).unref()

server.listen(port, "0.0.0.0", () => {
  if (!fs.existsSync(path.join(demo, "index.html"))) console.log("画面がまだありません。先に npm run build で書き出してください。")
  console.log(`この PC で開く：http://localhost:${port}/`)
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === "IPv4" && !a.internal) console.log(`同じ Wi-Fi の端末で開く：http://${a.address}:${port}/`)
  console.log("止めるときは Ctrl+C")
})
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { for (const l of listeners) l.res.end(); server.close(); db.close(); process.exit(0) })

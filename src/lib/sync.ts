/* 端末の間の同期（試作）。tools/server.mjs から開いたとき（http://）だけ働く。
   file:// で開いたとき・サーバーに届かないときは何もせず、記録は今までどおり localStorage だけで動く。
   送る単位は「所」＝まとまり（recs・memos など）とキー（1人の1日など）。変わった所だけを送るので、2台が別の人・別の日を変えても、片方が消えない。
   同じ所を2台が変えたら、あとから届いたほうが残る */

type State = Record<string, unknown>
/** 1つの所。v が null＝消えた。まとまりそのものが値のとき（start）は k が "" */
type Cell = [sec: string, k: string, v: unknown]
type Reply = { app?: string; epoch: string; rev: number; cells: Cell[] }

const isMap = (v: unknown): v is State => !!v && typeof v === "object" && !Array.isArray(v)
const id = (sec: string, k: string) => sec + "\n" + k
/** 記録を、所ごとの値（JSON の文字）にばらす */
function flat(s: State) {
  const m = new Map<string, string>()
  for (const [sec, v] of Object.entries(s)) {
    if (isMap(v)) for (const [k, x] of Object.entries(v)) m.set(id(sec, k), JSON.stringify(x))
    else m.set(id(sec, ""), JSON.stringify(v))
  }
  return m
}
function setCell(s: State, sec: string, k: string, j: string | undefined) {
  if (k === "") { if (j === undefined) delete s[sec]; else s[sec] = JSON.parse(j); return }
  const m = (isMap(s[sec]) ? s[sec] : (s[sec] = {})) as State
  if (j === undefined) delete m[k]; else m[k] = JSON.parse(j)
}

/** 同期を始める。read＝今の記録、write＝ほかの端末から届いた記録に置き換えて描き直す。返すのは「記録を変えた」と知らせる関数 */
export function startSync(store: string, read: () => State, write: (s: State) => void): () => void {
  if (!/^https?:$/.test(location.protocol)) return () => {}
  const q = "store=" + encodeURIComponent(store)
  /** サーバーにあると分かっている値。null＝まだつながっていない */
  let shadow: Map<string, string> | null = null
  let rev = 0, epoch = "", off = false, es: EventSource | null = null
  // 読む・送るは、1つずつ順に
  let chain: Promise<unknown> = Promise.resolve()
  const run = (f: () => Promise<unknown>) => { chain = chain.then(f).catch(() => {}) }
  const get = async (p: string): Promise<Reply | null> => {
    const r = await fetch(p, { cache: "no-store" })
    const j = r.ok ? await r.json().catch(() => null) : null
    return j?.app === "visit_memo" ? j : null
  }

  /** 始めと、サーバーの DB が作り直されたとき：サーバーの記録をまるごと読む。サーバーが空なら、この端末の記録を預ける */
  async function join() {
    const boot = flat(read())
    let r: Reply | null
    try { r = await get("/api/state?" + q) } catch { if (!shadow) setTimeout(() => run(join), 3000); return }
    if (!r) { off = true; return } // 同期のサーバーではない（ただのファイル置き場など）
    epoch = r.epoch; rev = r.rev
    shadow = new Map(r.cells.map(([sec, k, v]) => [id(sec, k), JSON.stringify(v)]))
    if (r.cells.length) {
      // サーバーの記録にする。読んでいる間にこの端末で変えた所だけは残して、あとで送る
      const s: State = {}, cur = flat(read())
      for (const [sec, k, v] of r.cells) setCell(s, sec, k, JSON.stringify(v))
      for (const i of new Set([...boot.keys(), ...cur.keys()])) if (boot.get(i) !== cur.get(i)) { const [sec, k] = i.split("\n"); setCell(s, sec, k, cur.get(i)) }
      if (JSON.stringify(s) !== JSON.stringify(read())) write(s)
    }
    listen()
    await push()
  }
  /** ほかの端末の変更を受け取る */
  async function pull() {
    if (!shadow) return
    const r = await get(`/api/changes?${q}&since=${rev}`)
    if (!r) return
    if (r.epoch !== epoch) return join()
    const s = read(), cur = flat(s)
    let hit = false
    for (const [sec, k, v] of r.cells) {
      const i = id(sec, k), j = v === null ? undefined : JSON.stringify(v)
      // この端末でまだ送っていない変更がある所は、この端末の値を残す（打っている途中のメモを戻さない）
      if (cur.get(i) === shadow.get(i) && cur.get(i) !== j) { setCell(s, sec, k, j); hit = true }
      if (j === undefined) shadow.delete(i); else shadow.set(i, j)
    }
    rev = r.rev
    if (hit) write(s)
    await push()
  }
  /** この端末で変えた所を送る */
  async function push() {
    if (!shadow) return
    const cur = flat(read()), cells: Cell[] = []
    for (const i of new Set([...shadow.keys(), ...cur.keys()])) if (shadow.get(i) !== cur.get(i)) { const [sec, k] = i.split("\n"), j = cur.get(i); cells.push([sec, k, j === undefined ? null : JSON.parse(j)]) }
    if (!cells.length) return
    const r = await fetch("/api/patch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ store, cells }) })
    const j: Reply | null = r.ok ? await r.json().catch(() => null) : null
    if (!j) throw new Error("patch")
    if (j.epoch !== epoch) return join()
    for (const [sec, k, v] of cells) { if (v === null) shadow.delete(id(sec, k)); else shadow.set(id(sec, k), JSON.stringify(v)) }
  }
  function listen() {
    if (es) return
    es = new EventSource("/api/events?" + q)
    es.onopen = () => run(pull) // つなぎ直したときに、切れていた間の分を取る
    es.onmessage = () => run(pull)
    es.onerror = () => { if (es?.readyState === 2) { es = null; setTimeout(() => { if (!es) listen() }, 3000) } }
  }
  // スマホで画面に戻ったとき
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !off) run(pull) })
  run(join)
  return () => { if (!off) run(push) }
}

import { STORE } from "./records"

/* 操作のログ（「実績の編集」だけが使う）。この画面でした変更を、1回ごとに、新しい順に 200 件まで残す。
   保存は localStorage の、記録とは別の名前（ページを開き直しても残る）。
   1件が持つのは「変えた所の、前と後の値」だけ。取り消すときは、その所だけを前の値に戻す（ほかの人・ほかの日・その後の操作にはさわらない）。
   まるごと変える操作（試作用のボタン）だけは、その前の記録の写し（snap）も持ち、取り消すとまるごと戻す */

/** 値。[値]＝ある、0＝ない */
type Val = [unknown] | 0
/** 変えた所の [前, 後]。まとまり（recs など）ごと・キーごと */
export type Patch = Record<string, Record<string, [Val, Val]>>
/** kind：bulk＝試作用のボタン、cancel＝取り消し（of＝取り消した相手）。done＝この操作を取り消した操作。memo＝メモを打っている間の、1回分のしるし */
export type Op = { id: number; t: number; who: string; uid?: number; day: string; what: string; p: Patch; kind?: "bulk" | "cancel"; of?: number; done?: number; snap?: string; memo?: string }

const KEY = "visit_memo_oplog2_" + STORE, MAX = 200

/** ログの全部（古い順） */
export function ops(): Op[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a : [] } catch { return [] }
}
function put(a: Op[]) {
  a = a.slice(-MAX)
  // 保存場所がいっぱいなら、古い半分を捨ててやり直す
  for (;;) { try { localStorage.setItem(KEY, JSON.stringify(a)); return } catch { if (a.length <= 1) return; a = a.slice(Math.ceil(a.length / 2)) } }
}
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const val = (o: Record<string, unknown>, k: string): Val => (k in o ? [o[k]] : 0)
/** 記録の写し2つを比べて、変わった所の [前, 後] を取り出す */
export function diff(before: string, after: string): Patch {
  const b = JSON.parse(before), a = JSON.parse(after), p: Patch = {}
  for (const sec of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (!isMap(b[sec]) || !isMap(a[sec])) { if (!same(b[sec], a[sec])) p[sec] = { "": [val(b, sec), val(a, sec)] }; continue }
    for (const k of new Set([...Object.keys(b[sec]), ...Object.keys(a[sec])])) if (!same(b[sec][k], a[sec][k])) (p[sec] ??= {})[k] = [val(b[sec], k), val(a[sec], k)]
  }
  return p
}
/** 1件足して、その番号を返す。メモを続けて打っている間は、前の1件にまとめる（「前」は打ち始める前のまま、「後」だけ新しくする） */
export function addOp(o: Omit<Op, "id">) {
  const a = ops(), last = a.at(-1)
  if (o.memo && last?.memo === o.memo) {
    last.t = o.t; last.what = o.what
    for (const [sec, keys] of Object.entries(o.p)) for (const [k, v] of Object.entries(keys)) { const old = (last.p[sec] ??= {})[k]; last.p[sec][k] = old ? [old[0], v[1]] : v }
    put(a)
    return last.id
  }
  const id = (last?.id ?? 0) + 1
  a.push({ ...o, id })
  put(a)
  return id
}
/** 取り消した・取り消しをやめた、の印を付け直す */
export function setDone(id: number, by: number | undefined) {
  const a = ops(), o = a.find((x) => x.id === id)
  if (!o) return
  if (by === undefined) delete o.done; else o.done = by
  put(a)
}
const each = (p: Patch, f: (sec: string, k: string, v: [Val, Val]) => void) => { for (const [sec, keys] of Object.entries(p)) for (const [k, v] of Object.entries(keys)) f(sec, k, v) }
const now = (s: Record<string, unknown>, sec: string, k: string): Val => (k === "" ? val(s, sec) : isMap(s[sec]) ? val(s[sec] as Record<string, unknown>, k) : 0)
/** その操作のあとに、同じ所が別の値に変わっているか（あとの操作や、スマホの画面で） */
export function moved(o: Op, snapshot: string) {
  const s = JSON.parse(snapshot)
  let hit = false
  each(o.p, (sec, k, v) => { if (!same(now(s, sec, k), v[1])) hit = true })
  return hit
}
/** その操作で変えた所だけを、前の値に戻した記録の写しを作る */
export function undone(o: Op, snapshot: string) {
  const s = JSON.parse(snapshot)
  each(o.p, (sec, k, [b]) => {
    if (k === "") { if (b) s[sec] = b[0]; else delete s[sec] }
    else if (b) (s[sec] ??= {})[k] = b[0]
    else delete s[sec]?.[k]
  })
  return JSON.stringify(s)
}
/** 「元に戻す」で次に取り消す1件：いちばん新しい、まだ取り消していない操作（取り消しそのものは飛ばす） */
export const undoTarget = (a: Op[]) => a.findLast((o) => !o.done && o.kind !== "cancel")

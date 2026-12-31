import { ArrowDownIcon, EraserIcon, HistoryIcon, Undo2Icon, FlaskConicalIcon, RotateCcwIcon, ShuffleIcon } from "lucide-react"
import { Fragment, useEffect, useState } from "react"
import { toast } from "sonner"

import { DeskPage, flat, mount, SearchBox, useMonth } from "@/components/page"
import { RecordForm } from "@/components/record-form"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { addOp, diff, moved, ops, setDone, undone, undoTarget, type Op } from "@/lib/oplog"
import { changed, clearAll, clearDay, counts, D, describe, has, mdw, memoOf, mn, NAMES, peek, randomMonth, resetAll, restore, rk, shift, snapshot, TODAY, TYPE, useRecords, USERS, view, W, watchChanges, type DayView } from "@/lib/records"
import { cn } from "@/lib/utils"

/* 実績の編集（パソコン）。1か月の表を出し、どの日も直せる。変更点（予定と違った日）の一覧は、別の画面（changes.tsx）。
   表のマスは、どの日が変わったかを色だけで出す：予定どおりの日は丸1つ、休みは赤の「休」、変わった日はオレンジの面に丸、追加は緑の「追」。
   何が変わったかは、マスには書かない（マスを押して、1日を直す画面で見る。変わった中身は、「変更点」の画面に言葉で出る） */

/** メモのある日の印。マスの左上の隅の、「メモ」と書いた小さい枠（白い面に濃い枠と字で、色の付いたマスの上でも読める） */
const MEMO_TAG = "rounded-[3px] border border-foreground/70 bg-card px-px text-[0.6rem] leading-[1.15] font-bold whitespace-nowrap text-foreground"
/** その人のその日の印。来る日は丸、休みは「休」、追加は「追」 */
function Glyph({ v }: { v: DayView }) {
  return (
    <span className="flex flex-col items-center gap-0.5 pt-2 font-bold">
      {v.x && (v.off ? <span className="text-base leading-none text-off-foreground">休</span>
        : v.add ? <span className="text-base leading-none">追</span>
        : <span className="size-2.5 rounded-full border-[1.5px] border-current opacity-70" />)}
    </span>
  )
}
/** 土曜と日曜。表の列の全体に、薄い色を付ける（休み・変更・追加の色とまぎれない、青みの灰色） */
const weekend = (d: string) => D(d).getDay() % 6 === 0
/** マスの面の色。赤＝休み、緑＝追加、オレンジ＝予定と変わった日 */
const face = (v: DayView) => (!v.x ? "" : v.off ? "bg-off" : v.add ? "bg-ok text-ok-foreground" : changed(v.x) ? "bg-warn text-warn-foreground" : "text-muted-foreground")
/** マスの説明（マウスを置いたときと、読み上げ） */
const tell = (d: string, uid: number, v: DayView) => [v.x ? describe(v.x) || "予定どおり" : "予定なし", memoOf(d, uid) && `メモ：${memoOf(d, uid)}`].filter(Boolean).join("　")

/* 操作のログ・「取り消す」・「元に戻す」（仕組みは lib/oplog.ts）。この画面でした変更を、1回ごとにログに残す。
   1回分 = マスを1つ押した・追加した・「クリア」を押した・試作用のボタンを1つ押した・取り消した。メモは1字ごとではなく、欄を離れるまでを1回分にする */
/** これからする操作の名前（試作用のボタン・取り消し）。ないときは、開いている1日の、変わった中身から名前を作る。keep＝まるごと変える操作なので、前の記録の写しも残す */
let pending: (Pick<Op, "who" | "uid" | "day" | "what" | "kind" | "of"> & { keep?: boolean }) | null = null
let openDay: { day: string; uid: number } | null = null, prev: ReturnType<typeof shot> | null = null, memoRun = 0
const session = Date.now().toString(36)
addEventListener("focusout", (e) => { if ((e.target as Element)?.tagName === "TEXTAREA") memoRun++ })
/** 1日の今の中身（ログに「入浴 なし」と書くために、変える前と後を比べる） */
function shot(day: string, uid: number) { const v = view(day, uid); return { x: !!v.x, off: v.off, add: v.add, has: v.slots.map((s) => s[1]) } }
function remember(before: string, memoOnly: boolean) {
  const p = diff(before, snapshot()), t = Date.now()
  if (pending) { const { keep, ...as } = pending; addOp({ t, ...as, p, snap: keep ? before : undefined }); return }
  if (!openDay) { addOp({ t, who: "", day: "", what: "変更", p }); return }
  const { day, uid } = openDay, was = prev, now = shot(day, uid)
  const what = memoOnly ? (memoOf(day, uid) ? "メモを書いた" : "メモを消した")
    : !was ? "変更"
    : !was.x && now.x ? "追加"
    : was.x && !now.x ? "追加を取り消した"
    : !was.off && now.off ? "休み"
    : was.off && !now.off ? "休みを取り消した"
    : NAMES.flatMap((n, i) => (was.has[i] === now.has[i] ? [] : [`${n} ${now.has[i] ? "あり" : "なし"}`])).join("、") || "変更"
  prev = now
  addOp({ t, who: USERS[uid].name, uid, day, what, p, memo: memoOnly ? `${session}:${day}|${uid}:${memoRun}` : undefined })
}
/** 名前を付けて、記録を変える。ログに残った1件の番号を返す（変わらなかったときも、1件残す） */
function run(as: NonNullable<typeof pending>, f: () => void) {
  const n = ops().at(-1)?.id
  pending = as
  try { f() } finally { pending = null }
  const last = ops().at(-1)?.id
  if (last !== undefined && last !== n) return last
  const { keep: _keep, ...rest } = as
  return addOp({ t: Date.now(), ...rest, p: {} })
}
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`
const clock = (t: number) => { const d = new Date(t), z = (n: number) => String(n).padStart(2, "0"); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}` }
/** ログの1件を、短い言葉で（知らせに出す） */
const named = (o: Op) => (o.who ? `${o.who} ${md(o.day)} の「${o.what}」` : `「${o.what}」`)
/** 取り消す前に確かめること。なければ null（そのまま取り消してよい）。
    まるごと変える操作：その前にまるごと戻すので、そのあとの変更も消える。1件の操作：その所が、あとで別の値に変わっているときだけ確かめる */
function doubt(o: Op) {
  if (o.snap) return `${named(o)} の前に、記録をまるごと戻します。そのあとの変更も消えます。`
  const cur = snapshot()
  if (!moved(o, cur)) return null
  if (o.uid === undefined) return "その所は、そのあとに変わっています。それでも戻しますか？"
  const { day, uid } = o, say = () => tell(day, uid, view(day, uid))
  return `今は「${say()}」になっています。それでも「${peek(undone(o, cur), say)}」に戻しますか？`
}
/** 取り消しの名前。取り消しを取り消したら「やり直し」、それをまた取り消したら「取り消し」（言葉を重ねない） */
const again = (what: string) => { const m = /^(取り消し|やり直し)：(.*)$/.exec(what); return m ? `${m[1] === "取り消し" ? "やり直し" : "取り消し"}：${m[2]}` : `取り消し：${what}` }
/** 1件を取り消す。その操作で変えた所だけを前の値に戻す（まるごと変える操作は、その前にまるごと戻す）。取り消しも1件として残り、相手に「取り消し済み」の印が付く */
function cancel(o: Op) {
  const by = run({ who: o.who, uid: o.uid, day: o.day, what: again(o.what), kind: "cancel", of: o.id, keep: !!o.snap }, () => restore(o.snap ?? undone(o, snapshot())))
  setDone(o.id, by)
  // 取り消しを取り消したら、元の操作は「取り消し済み」でなくなる
  if (o.of !== undefined) setDone(o.of, undefined)
  toast(`${named(o)} を取り消しました`, { id: "undo", duration: 4000 })
}
/** 試作用のボタンを押す。1回の変更としてログに残り、取り消せる */
function demo(f: () => void, name: string, said: string) {
  run({ who: "", day: "", what: name, kind: "bulk", keep: true }, f)
  toast(said, { id: "undo", duration: 4000 })
}

/** 履歴（操作のログ）の一覧。新しい順。行の「取り消す」で、その1件だけを取り消す。確かめることがあるとき（doubt）だけ、行の下で1回確かめる。取り消した行は、薄くして線を引く */
function History({ first, onClose }: { first: number | null; onClose: () => void }) {
  const list = ops().reverse()
  const [ask, setAsk] = useState<{ id: number; said: string } | null>(() => { const o = list.find((x) => x.id === first), said = o && doubt(o); return o && said ? { id: o.id, said } : null })
  const press = (o: Op) => { const said = doubt(o); if (said) setAsk({ id: o.id, said }); else { cancel(o); setAsk(null) } }
  return (
    <>
      <div className="flex items-center gap-3 border-b px-5 py-3">
        <DialogTitle className="text-xl font-bold">履歴</DialogTitle><span className="text-sm text-muted-foreground tabular-nums">{list.length}件</span>
        <Button variant="outline" className="ml-auto h-10 text-base" onClick={onClose}>閉じる</Button>
      </div>
      {list.length === 0 ? <p className="py-16 text-center text-lg text-muted-foreground">まだ、ありません</p> : (
        <div className="overflow-y-auto">
          <table className="w-full text-base tabular-nums [&_td]:px-3 [&_td]:py-1.5 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm [&_th]:font-medium [&_th]:text-muted-foreground">
            <thead className="sticky top-0 z-10 bg-background"><tr><th className="pl-5!">日時</th><th>利用者</th><th>日</th><th>変更</th><th /></tr></thead>
            <tbody>
              {list.map((o) => (
                <Fragment key={o.id}>
                  <tr data-op={o.id} data-done={o.done ? "" : undefined} className={cn("border-t", ask?.id === o.id && "bg-warn/60", o.done && "text-muted-foreground")}>
                    <td className="pl-5! whitespace-nowrap text-muted-foreground">{clock(o.t)}</td>
                    <td className={cn("whitespace-nowrap", !o.done && "font-semibold")}>{o.who}</td>
                    <td className="whitespace-nowrap">{o.day && md(o.day)}</td>
                    <td className={cn(o.done && "line-through")}>{o.what}</td>
                    <td className="pr-5! text-right whitespace-nowrap">
                      {o.done ? <span className="text-sm">取り消し済み</span> : <Button variant="outline" className="h-9" disabled={ask?.id === o.id} onClick={() => press(o)}>取り消す</Button>}
                    </td>
                  </tr>
                  {ask?.id === o.id && (
                    <tr data-ask className="bg-warn/60">
                      <td colSpan={5} className="pr-5! pb-3! pl-5!">
                        <span className="flex items-center gap-2"><b className="mr-auto font-semibold">{ask.said}</b><Button className="h-9" onClick={() => { cancel(o); setAsk(null) }}>戻す</Button><Button variant="outline" className="h-9 bg-card" onClick={() => setAsk(null)}>やめる</Button></span>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function EditPage() {
  useRecords()
  const nav = useMonth(), month = nav.month
  const [open, setOpen] = useState<{ day: string; uid: number } | null>(null)
  useEffect(() => { watchChanges(remember); return () => watchChanges(null) }, [])
  openDay = open
  prev = open && shot(open.day, open.uid)
  const [logOpen, setLogOpen] = useState(false), [logFirst, setLogFirst] = useState<number | null>(null)
  // 直前の、まだ取り消していない1件を取り消す。確かめることがあるときは、履歴を開いて、その行で確かめる
  const target = undoTarget(ops())
  const undo = () => { if (!target) return; if (!target.snap && doubt(target)) { setLogFirst(target.id); setLogOpen(true) } else cancel(target) }
  const [q, setQ] = useState("")
  const word = flat(q)
  // 人ごとの数：予定、実績
  const num = new Map(USERS.map((u) => [u.id, counts(u.id, month)]))
  // 並べ替え：「実績」の見出しを押すと、予定と実績のズレの大きい順（ズレのある人が上。同じズレの人どうしは名前の順）。もう一度押すと、名前の順に戻る
  const [byGap, setByGap] = useState(false)
  const gap = (id: number) => { const c = num.get(id)!; return Math.abs(c.real - c.plan) }
  const users = USERS.filter((u) => flat(u.name).includes(word))
  if (byGap) users.sort((a, b) => gap(b.id) - gap(a.id) || a.id - b.id)
  const days: string[] = []
  for (let d = month + "-01"; has(d, month); d = shift(d, 1)) days.push(d)

  return (
    <DeskPage title="実績の編集" month={nav} stick tools={<>
      <Button variant="outline" className="h-10 text-base" disabled={!target} onClick={undo}><Undo2Icon />元に戻す</Button>
      <Button variant="outline" className="h-10 text-base" onClick={() => { setLogFirst(null); setLogOpen(true) }}><HistoryIcon />履歴</Button>
      <SearchBox value={q} onChange={setQ} />
    </>}>
      {/* 縦に送るのはページだけ（表の中では送らない）。見出しの行は、月の行のすぐ下に残す。途中の入れ物に overflow があると残らないので、Card と表の入れ物の overflow を外す */}
      {users.length === 0 ? <p className="py-16 text-center text-lg text-muted-foreground">当てはまる人がいません</p> : <Card className="gap-0 overflow-visible rounded-t-none py-0 [&_tr:last-child>td:first-child]:rounded-bl-xl [&_tr:last-child>td:last-child]:rounded-br-xl [&>[data-slot=table-container]]:overflow-visible">
        <Table className="border-separate border-spacing-0 text-center tabular-nums [&_td]:border-r [&_td]:border-b [&_td]:p-0 [&_th]:border-r [&_th]:border-b [&_th]:px-0 [&_th]:text-center">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky top-14 z-20 w-px bg-card px-2.5! text-left! whitespace-nowrap">利用者</TableHead>
              {days.map((d) => {
                const w = D(d).getDay()
                return (
                  <TableHead key={d} className={cn("sticky top-14 z-20 h-13 text-xs leading-tight", weekend(d) ? "bg-weekend" : "bg-card", w === 0 && "text-off-foreground", w === 6 && "text-blue-700", d === TODAY && "bg-primary text-primary-foreground")}>
                    <b className="block text-base leading-tight">{+d.slice(8)}</b>{W[w]}
                  </TableHead>
                )
              })}
              <TableHead className="sticky top-14 z-20 min-w-10 bg-card text-xs">予定</TableHead><TableHead aria-sort={byGap ? "descending" : undefined} className="sticky top-14 z-20 min-w-10 bg-card p-0! text-xs">
                {/* 並べ替えているときだけ、下向きの矢印を出す */}
                <button type="button" data-sort="real" aria-pressed={byGap} onClick={() => setByGap(!byGap)} title="予定と実績のズレが大きい順に並べる" aria-label="実績のズレが大きい順に並べる"
                  className={cn("flex h-full min-h-13 w-full cursor-pointer flex-col items-center justify-center gap-0.5 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset", byGap && "font-bold text-primary")}>
                  実績{byGap && <ArrowDownIcon className="size-3.5" strokeWidth={3} />}
                </button>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => {
              const c = num.get(u.id)!
              return (
                <TableRow key={u.id}>
                  <TableCell className="w-px px-2.5! text-left text-base leading-tight font-semibold whitespace-nowrap">{u.name}{u.type !== "78" && <span className="block text-[0.68rem] leading-none font-normal text-muted-foreground">{TYPE[u.type]}</span>}</TableCell>
                  {days.map((d) => {
                    const k = rk(d, u.id), v = view(d, u.id), memo = memoOf(d, u.id), text = `${mdw(d)} ${tell(d, u.id, v)}`
                    return (
                      <TableCell key={d} className={cn("relative", weekend(d) && "bg-weekend")}>
                        <button type="button" data-cell={k} title={text} aria-label={`${u.name} ${text}`} onClick={() => setOpen({ day: d, uid: u.id })}
                          className={cn("group/cell flex h-full min-h-11 w-full min-w-[1.6rem] cursor-pointer items-center justify-center hover:ring-2 hover:ring-primary hover:ring-inset focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                            face(v))}>
                          {v.x ? <Glyph v={v} /> : !memo && <span className="text-base font-normal text-primary opacity-0 group-hover/cell:opacity-100">＋</span>}
                        </button>
                        {memo && <span aria-hidden className={cn(MEMO_TAG, "pointer-events-none absolute top-px left-px")}>メモ</span>}
                      </TableCell>
                    )
                  })}
                  <TableCell>{c.plan}</TableCell>{/* 実績が予定と違う人は、オレンジにする（増えても減っても同じ色） */}<TableCell className={cn("text-lg font-bold", c.real !== c.plan && "bg-warn text-warn-foreground")}>{c.real}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>}

      {/* 試作用の道具（デモで見せるため）。仕事で使う部品とまぎれないように、いちばん下に、点線の枠でまとめる。どれも、月の行の「元に戻す」で、押す前に戻せる */}
      <section className="mt-6 flex flex-wrap items-center gap-2 justify-self-start rounded-lg border border-dashed border-muted-foreground/50 px-3 py-2">
        <h2 className="mr-1 flex items-center gap-1 text-sm font-semibold text-muted-foreground"><FlaskConicalIcon className="size-4" />試作用</h2>
        <Button variant="outline" onClick={() => demo(() => randomMonth(month), "ランダムで入れる", `${mn(month)}の記録をランダムに入れました`)}><ShuffleIcon />ランダムで入れる</Button>
        <Button variant="outline" onClick={() => demo(clearAll, "すべてクリア", "記録をすべて消しました")}><EraserIcon />すべてクリア</Button>
        <Button variant="outline" onClick={() => demo(resetAll, "見本に戻す", "見本に戻しました")}><RotateCcwIcon />見本に戻す</Button>
      </section>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent showCloseButton={false} aria-describedby={undefined} className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-background p-0 text-base sm:max-w-lg">
          <DialogTitle className="sr-only">記録を直す</DialogTitle>
          {open && <RecordForm key={rk(open.day, open.uid)} {...open} onClose={() => setOpen(null)} onClear={() => run({ who: USERS[open.uid].name, uid: open.uid, day: open.day, what: "クリア" }, () => clearDay(open.day, open.uid))} />}
        </DialogContent>
      </Dialog>
      <Dialog open={logOpen} onOpenChange={setLogOpen}>
        <DialogContent showCloseButton={false} aria-describedby={undefined} className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden bg-background p-0 text-base sm:max-w-4xl">
          {logOpen && <History first={logFirst} onClose={() => setLogOpen(false)} />}
        </DialogContent>
      </Dialog>
    </DeskPage>
  )
}

mount(<EditPage />)

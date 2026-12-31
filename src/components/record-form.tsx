import { CircleIcon, EraserIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { addUsual, changed, flipSlot, GROUPS, HEADS, mdw, memoOf, NAMES, setMemo, useRecords, USERS, view } from "@/lib/records"
import { cn } from "@/lib/utils"

/* 1人の1日の記録を直す部品。実績の記録（スマホ）の1人の画面と、実績の編集（パソコン）で同じものを使う。
   今日すること（午前・午後・迎え・入浴・送り）が、ある・ないの状態で並び、押すとその場で切り替わる（「記録する」のボタンはない）。
   予定と変わった所は、増えたのも減ったのも、同じオレンジ。赤＝休み、緑＝人に付く「追加」の印 */

/** 予定と変わった所の面 */
export const WARN = "bg-warn text-warn-foreground"
/** 読み上げ用。予定と変わった所は、色だけでなく言葉でも伝える */
export const say = (plan: boolean, has: boolean) => `${has ? "" : "なし"}${plan !== has ? "（予定と違う）" : ""}`

/** 人に付く「追加」の印（緑） */
export const AddTag = () => <span className="rounded-md bg-ok px-1.5 text-[0.75rem] leading-5 font-bold whitespace-nowrap text-ok-foreground">追加</span>
/** 名前の横に出す印：追加（緑）、休み・取消（赤） */
export function DayState({ day, uid }: { day: string; uid: number }) {
  const v = view(day, uid)
  return <>{v.add && <AddTag />}{v.off && !v.none && <span className="rounded-lg bg-off-foreground px-2 text-xl leading-9 font-bold whitespace-nowrap text-white">{v.gone ? "取消" : "休み"}</span>}</>
}

/** メモの欄と、高さを決める見えない箱で、同じにする字と余白。空でも4行ぶん */
const MEMO = "col-start-1 row-start-1 min-h-32 w-full border px-3 py-2 text-lg leading-7"
/** 押して切り替えるマス。どの人にも同じ5つを同じ場所に置き、どれも押せる。状態は「ある」（◯ と太い字）と「なし」（◯ がなく、薄い字）の2つだけ。予定と変わったマスは、面がオレンジになる */
const TILE = "flex h-20 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 border text-lg whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring"

/** 5つのマスとメモ。午前も午後もない日が、休み。続きの入力は求めない。locked：見るだけ（薄くして、押せない・書けない。スマホの、今日でない日） */
export function DayEditor({ day, uid, locked }: { day: string; uid: number; locked?: boolean }) {
  useRecords()
  const v = view(day, uid), off = v.off
  // まとまりの中のマスは、くっつけて1組に見せる
  const tile = (i: number, n: number, g: number[]) => {
    const plan = v.slots[i][0], on = !off && v.slots[i][1], warn = plan !== on && !v.none && (!off || i < 2) // 休みの日は、午前・午後だけを「変わった」と出す
    return (
      <button key={i} type="button" aria-pressed={on} disabled={locked} onClick={() => flipSlot(day, uid, i)} className={cn(TILE, g.length === 1 ? "rounded-xl" : n === 0 ? "rounded-l-xl" : "-ml-px rounded-r-xl", warn ? cn("border-transparent", WARN) : "border-input bg-card", on ? "font-bold" : "font-normal")}>
        {/* ある＝◯。なし＝同じ場所に灰色の横棒（「なし」と決まっていることが見える。オレンジの面の上でも灰色のまま） */}
        {on ? <CircleIcon className={cn("size-5", !warn && "text-primary")} strokeWidth={3.5} /> : <span data-dash className="flex size-5 items-center"><span className="h-[3px] w-full rounded-full bg-neutral-500/70" /></span>}
        <span className={cn(!on && "opacity-55")}>{NAMES[i]}</span>
        <span className="sr-only">{say(plan, on)}</span>
      </button>
    )
  }
  return (
    <div inert={locked} data-locked={locked || undefined} className={cn("mt-4 grid grid-cols-[minmax(0,1fr)] gap-4", locked && "opacity-55")}>
      {/* 項目ごとに1段：午前・午後／送迎／入浴。休みの日は、送迎と入浴を薄くして、押せなくする */}
      {GROUPS.map((g, n) => (
        <section key={n} inert={off && n > 0} className={cn(off && n > 0 && "opacity-35")}>
          <h2 className="pb-1 pl-1 text-base text-muted-foreground">{HEADS[n]}</h2>
          <div className="flex">{g.map(tile)}</div>
        </section>
      ))}
      {/* 決まった項目のほかのこと。打つたびに覚える。休みの日も書ける。
          押すマスと間違えないように、角を四角にする（マスは角が丸い）。面と枠はマスと同じ */}
      <label className="grid gap-1">
        <span className="pl-1 text-base text-muted-foreground">メモ</span>
        {/* 書いた分だけ下に伸びる：同じ字を入れた見えない箱を重ね、その高さに欄を合わせる（欄の中では送らない） */}
        <span className="grid">
          <span aria-hidden className={cn(MEMO, "invisible break-words whitespace-pre-wrap")}>{memoOf(day, uid) + "\n"}</span>
          <textarea
            value={memoOf(day, uid)} readOnly={locked} onChange={(ev) => !locked && setMemo(day, uid, ev.target.value)}
            className={cn(MEMO, "resize-none overflow-hidden rounded-none bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring")}
          />
        </span>
      </label>
    </div>
  )
}

/** パソコンの、1人の1日を直す画面（ダイアログの中身）。スマホの1人の画面と同じ並び。予定のない日は、「追加」でふだんの予定の値を足す。
    onClear を渡すと、いちばん下に「クリア」が出る（その日の記録とメモを消して、予定どおりに戻す。変わった所もメモもない日は、押せない） */
export function RecordForm({ day, uid, onClose, onClear }: { day: string; uid: number; onClose: () => void; onClear?: () => void }) {
  useRecords()
  const v = view(day, uid)
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
      {/* 「閉じる」は右上に置く（下に置くと、メモが画面からはみ出す） */}
      <div className="flex items-start gap-3">
        <div className="mr-auto">
          <p className="text-lg text-muted-foreground">{mdw(day)}{v.none && "　予定なし"}</p>
          <h2 className="flex items-center gap-2 text-3xl font-bold">{USERS[uid].name}<DayState day={day} uid={uid} /></h2>
        </div>
        {/* 曜日で時間が違う人は、午前か午後を選んで足す（取り消した追加を戻すときは、そのまま戻す） */}
        {!v.x && (USERS[uid].at && !v.gone ? (["am", "pm"] as const) : [undefined]).map((h) => <Button key={h ?? "all"} size="touch" className="bg-ok text-ok-foreground hover:bg-ok/80" onClick={() => addUsual(day, uid, h)}><PlusIcon className="size-5" />{h ? (h === "am" ? "午前" : "午後") : "追加"}</Button>)}
        <Button variant="outline" size="touch" className="bg-card" onClick={onClose}>閉じる</Button>
      </div>
      <DayEditor day={day} uid={uid} />
      {onClear && (
        <div className="mt-4 flex justify-end">
          <Button variant="outline" className="h-10 bg-card text-base" disabled={!(v.x && changed(v.x)) && !memoOf(day, uid)} onClick={onClear}><EraserIcon />クリア</Button>
        </div>
      )}
    </div>
  )
}

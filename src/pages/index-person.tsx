import { ChevronLeftIcon, ChevronRightIcon, LockIcon, PencilIcon, StickyNoteIcon } from "lucide-react"

import { AddTag, DayEditor, DayState, say, WARN } from "@/components/record-form"
import { Button } from "@/components/ui/button"
import { GROUPS, halfOf, HEADS, mdw, memoOf, NAMES, slots, TODAY, toggleOff, useRecords, USERS, type Entry } from "@/lib/records"
import { cn } from "@/lib/utils"

/* 実績の記録の、一覧の1行と、1人だけの画面。どちらも、その人の今日の中身（午前・午後・迎え・入浴・送り）を同じ並びで出す。
   状態は「ある」と「なし」の2つだけ。予定と変わった所は、増えたのも減ったのも、同じオレンジにする。赤＝休み、緑＝人に付く「追加」の印。
   項目の決まりと押したときの動きは `records.ts`、1人の画面の5つのマスとメモは `record-form.tsx`（パソコンの編集と同じ部品） */

/** 今日でない日の日付の見た目。一覧と1人の画面で同じ */
export const OTHER_DAY = "rounded-lg bg-foreground px-2 text-background"
/** 今日でない日の印。見るだけ（押せない）か、修正中（「記録を修正」で確かめたあと）か。一覧と1人の画面で同じ */
export const DayMode = ({ fixing }: { fixing: boolean }) => fixing
  ? <span className={cn("flex items-center gap-1 rounded-lg px-2 text-base leading-8 font-bold whitespace-nowrap", WARN)}><PencilIcon className="size-4" />修正中</span>
  : <span className="flex items-center gap-1 text-base leading-8 whitespace-nowrap text-muted-foreground"><LockIcon className="size-4" />見るだけ</span>
/** 一覧のまとまり。予定（その人のふだんの時間）で分けるので、記録しても行の場所は変わらない */
export const PARTS = ["1日", "午前", "午後"] as const
export const partOf = (x: Entry) => { const h = halfOf(x.u.s, x.u.e); return h === "am" ? 1 : h === "pm" ? 2 : 0 }
/** まとまりの見出しの行（名前と人数） */
export function PartHead({ n, count }: { n: number; count: number }) {
  return <li className="flex items-baseline gap-2 border-b bg-muted px-3 py-1.5"><b className="text-base">{PARTS[n]}</b><span className="text-[0.875rem] text-muted-foreground tabular-nums">{count}人</span></li>
}
const RED = "border-transparent bg-off-foreground text-white"

/** 一覧の列の見出し。下の行の、午前・午後／迎え・送り／入浴と同じ幅で並べる */
export const ListHead = () => (
  <li aria-hidden className="flex items-center border-b bg-muted/60 py-1 pl-2.5 text-[0.8rem] leading-5 text-muted-foreground">
    <span className="-ml-1 flex items-center">
      {GROUPS.map((g, n) => <span key={n} className={cn("pl-2", n > 0 && "ml-1.5 border-l pl-3.5", g.length > 1 ? "w-20" : "w-10", n > 0 && (g.length > 1 ? "w-[5.375rem]" : "w-[2.875rem]"))}>{HEADS[n]}</span>)}
    </span>
  </li>
)

/** 一覧の1行。名前の下に、午前・午後／迎え・送り／入浴が、まとまりごとに線で区切られて、どの行でも同じ場所に並ぶ。あるものは言葉、ないものは小さい点。予定と変わった場所だけ、オレンジになる。
    押せるのは2つ：左（名前と今日の中身）で1人の画面、右端の「休み」で休みにする・戻す。locked（見るだけ）のときは、「休み」を薄くして押せなくする */
export function Row({ x, day, locked, onOpen }: { x: Entry; day: string; locked?: boolean; onOpen: () => void }) {
  const v = { slots: slots(x), off: !!x.r?.off }, memo = memoOf(day, x.u.id)
  const cell = (i: number) => {
    const [plan, has] = v.slots[i]
    // 休みの行は、予定にあったものを薄く出す
    return (
      <span key={i} className={cn("flex h-7 w-10 shrink-0 items-center justify-center rounded-md text-[0.875rem] font-bold whitespace-nowrap", v.off ? "text-muted-foreground line-through" : plan !== has && WARN)}>
        {(v.off ? plan : has) ? NAMES[i] : <span className={cn("size-1 rounded-full", !v.off && plan ? "size-1.5 bg-warn-foreground" : "bg-input")} />}
        <span className="sr-only">{!(v.off ? plan : has) && NAMES[i]}{!v.off && say(plan, has)}</span>
      </span>
    )
  }
  const body = (
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-1.5"><span className="truncate text-lg leading-6 font-bold">{x.u.name}</span>{x.a && <AddTag />}<ChevronRightIcon className="size-4 shrink-0 text-foreground/40" /></span>
      {/* 項目のまとまりの間に、細い線を入れる */}
      <span className="-ml-1 flex items-center">
        {GROUPS.map((g, n) => <span key={n} className={cn("flex items-center", n > 0 && "ml-1.5 border-l pl-1.5")}>{g.map(cell)}</span>)}
      </span>
      {/* メモは、1行だけ出す。続きは1人の画面で読む */}
      {memo && <span className="mt-0.5 flex items-center gap-1 text-[0.875rem] leading-6 text-muted-foreground"><StickyNoteIcon className="size-4 shrink-0" /><span className="truncate">{memo.trim().split("\n")[0]}</span></span>}
    </span>
  )
  const face = "flex min-h-16 min-w-0 flex-1 items-center gap-1 py-1.5 pl-2.5 text-left"
  const rest = "flex size-11 shrink-0 items-center justify-center rounded-lg text-[0.875rem] font-bold whitespace-nowrap"
  return (
    <li data-uid={x.u.id} className={cn("flex scroll-mt-44 scroll-mb-3 items-center gap-1 border-b pr-1 last:border-b-0", v.off && "bg-off")}>
      <button type="button" onClick={onOpen} className={cn(face, "cursor-pointer self-stretch focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset hover:bg-foreground/5 active:bg-foreground/10")}>{body}</button>
      <button type="button" aria-pressed={v.off} disabled={locked} onClick={() => toggleOff(day, x.u.id)} className={cn(rest, "cursor-pointer border outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:opacity-35", v.off ? RED : "border-input bg-card enabled:hover:bg-muted")}>{x.a ? "取消" : "休み"}</button>
    </li>
  )
}

/** 1人だけの画面。日付と名前の下に、パソコンの編集と同じ5つのマスとメモを置く */
export function PersonPage({ day, uid, locked, onClose }: { day: string; uid: number; locked?: boolean; onClose: () => void }) {
  useRecords()
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button type="button" variant="ghost" className="-ml-2 h-12 self-start px-2 text-lg text-primary" onClick={onClose}><ChevronLeftIcon className="size-6" />一覧</Button>
      <p className="mt-2 flex items-center gap-2"><span className={cn("w-fit text-lg", day === TODAY ? "text-muted-foreground" : OTHER_DAY)}>{mdw(day)}</span>{day !== TODAY && <DayMode fixing={!locked} />}</p>
      <h1 className="flex items-center gap-2 text-3xl font-bold">{USERS[uid].name}<DayState day={day} uid={uid} /></h1>
      <DayEditor day={day} uid={uid} locked={locked} />
    </div>
  )
}

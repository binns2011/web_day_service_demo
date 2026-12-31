import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon } from "lucide-react"
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react"

import { HomeLink, mount, Trial } from "@/components/page"
import { Button } from "@/components/ui/button"
import { addUsual, changed, entries, MAX, mdw, MIN, shift, TODAY, useRecords, USERS, type Half } from "@/lib/records"
import { cn } from "@/lib/utils"
import { PickPage } from "./index-pick"
import { DayMode, ListHead, OTHER_DAY, PartHead, partOf, PARTS, PersonPage, Row } from "./index-person"

/* 実績の記録（スマホ。パソコンでも同じ画面を開ける）。来る人を1つの一覧に並べ、1人ずつ今日の中身を出す。記録しても並びは動かさない。名前を押すと、その人だけの画面になる。今日でない日（前の日・先の日）は見るだけで、「記録を修正」を押して確かめたあとだけ直せる。ほかの画面へのリンクは、パソコンの幅のときの「ホーム」だけ */
history.scrollRestoration = "manual"
const row = (uid: number) => document.querySelector<HTMLElement>(`[data-uid="${uid}"]`)

/** 今どの画面か（1人の画面・選ぶ画面・一覧）を、ブラウザーの履歴に覚えさせる。再読み込みしても同じ画面が開き、「戻る」を押した数と画面がずれない */
type Place = { open?: number; pick?: boolean; day?: string }
const place = (): Place => { const s = history.state as Place | null; return typeof s?.open === "number" || s?.pick === true ? s : {} }

function RecordPage() {
  useRecords()
  const [day, setDay] = useState(() => place().day ?? TODAY)
  const [open, setOpen] = useState<number | null>(() => place().open ?? null)
  const [pick, setPick] = useState(() => !!place().pick)
  // 今日でない日は、見るだけ。「記録を修正」→ 確かめ（ask）→「直す」で、その日だけ直せる（fix）。日を移る・開き直すと、見るだけに戻る
  const [fix, setFix] = useState(false), [ask, setAsk] = useState(false)
  const locked = day !== TODAY && !fix
  const hold = useRef<{ uid: number; y: number } | null>(null)

  // スマホの「戻る」でも一覧に戻る
  useEffect(() => {
    const f = () => { const p = place(); if (p.day) setDay(p.day); setOpen(p.open ?? null); setPick(!!p.pick) }
    addEventListener("popstate", f)
    return () => removeEventListener("popstate", f)
  }, [])
  const show = (uid: number) => { history.pushState({ open: uid, day } satisfies Place, ""); hold.current = { uid, y: scrollY }; setOpen(uid) }
  // 予定のない人を選ぶ画面も、スマホの「戻る」で一覧に戻る
  const choose = () => { history.pushState({ pick: true, day } satisfies Place, ""); setPick(true) }
  // 一覧に戻ったら、元の場所に戻し、今の人が見える所まで送る
  useLayoutEffect(() => {
    if (open !== null || pick) { scrollTo(0, 0); return } // scrollTo の戻り値を返すと、React が片づけの関数と間違えて落ちる
    const h = hold.current
    hold.current = null
    if (!h) return
    scrollTo(0, h.y)
    row(h.uid)?.scrollIntoView({ block: "nearest" })
  }, [open, pick])
  const go = (d: string) => { setPick(false); setFix(false); setAsk(false); setDay(d); scrollTo(0, 0) }
  // 予定のない人は、名前を選んだら終わり。ふだんの予定の値で足し、足した人が見える所まで送る
  const add = (u: (typeof USERS)[number], half?: Half) => {
    addUsual(day, u.id, half)
    hold.current = { uid: u.id, y: 0 }
    history.back()
  }

  if (open !== null) return <PersonPage day={day} uid={open} locked={locked} onClose={() => history.back()} />

  const all = entries(day)
  if (pick) return <PickPage day={day} users={USERS.filter((u) => !all.some((x) => x.u.id === u.id))} onPick={add} onClose={() => history.back()} />
  /* 1日・午前・午後の3つに分け、中は名前の順。予定で分けるので、記録しても行は動かない（予定のない人は、ふだんの時間の所。曜日で時間が違う人は、来た時間の所） */
  const list = [...all].sort((a, b) => a.u.name.localeCompare(b.u.name, "ja"))
  const parts = PARTS.map((_, n) => list.filter((x) => partOf(x) === n))

  return (
    <div className="mx-auto max-w-xl pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">{/* ホームに戻るボタンは、パソコンの幅のときだけ。スマホは、この画面をブックマークして使う */}<HomeLink className="mr-3 hidden md:inline-flex" /><h1 className="mr-auto text-sm text-muted-foreground">実績の記録</h1><Trial /></div>
      <header className="sticky top-0 z-10 bg-background px-4 pt-1 pb-2">
        <div className="flex items-center gap-2">
        <div className="mr-auto">
          {/* 今日でない日は、日付を濃い面で囲む（今日と間違えて書かないように） */}
          <b className={cn("block w-fit whitespace-nowrap text-3xl leading-tight tabular-nums", day !== TODAY && OTHER_DAY)}>{mdw(day)}</b>
          <span className="flex items-center gap-2 text-base whitespace-nowrap text-muted-foreground">
            <span>来る人 {list.filter((x) => !x.r?.off).length}</span><span>変更 {list.filter(changed).length}</span>
            {day !== TODAY && <Button variant="ghost" className="-my-2 h-11 px-1 text-base font-bold text-primary" onClick={() => go(TODAY)}>今日へ</Button>}
          </span>
        </div>
        <Button variant="outline" className="size-12 rounded-xl" aria-label="前の日" disabled={day <= MIN} onClick={() => go(shift(day, -1))}><ChevronLeftIcon className="size-6" /></Button>
        <Button variant="outline" className="size-12 rounded-xl" aria-label="次の日" disabled={day >= MAX} onClick={() => go(shift(day, 1))}><ChevronRightIcon className="size-6" /></Button>
        </div>
        {/* 今日でない日：見るだけ →「記録を修正」→ この場で確かめる →「修正中」。どの状態かが、送っても上に見える */}
        {day !== TODAY && (ask ? (
          <div className="mt-2 flex items-center gap-2 rounded-xl border-2 border-foreground bg-card py-1.5 pr-1.5 pl-3">
            <b className="mr-auto text-base leading-tight">{mdw(day)}の記録を直します</b>
            <Button className="h-11 px-4 text-base" onClick={() => { setFix(true); setAsk(false) }}>直す</Button>
            <Button variant="outline" className="h-11 px-3 text-base" onClick={() => setAsk(false)}>やめる</Button>
          </div>
        ) : (
          <div className="mt-2 flex min-h-11 items-center gap-2">
            <DayMode fixing={fix} />
            {fix
              ? <Button variant="outline" className="ml-auto h-11 px-4 text-base" onClick={() => setFix(false)}>修正を終える</Button>
              : <Button variant="outline" className="ml-auto h-11 px-4 text-base" onClick={() => setAsk(true)}><PencilIcon />記録を修正</Button>}
          </div>
        ))}
      </header>
      <main className="px-3 pt-1">
        {list.length > 0 ? (
          <ul className="overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
            <ListHead />
            {parts.map((g, n) => g.length > 0 && (
              <Fragment key={n}>
                <PartHead n={n} count={g.length} />
                {g.map((x) => <Row key={x.u.id} x={x} day={day} locked={locked} onOpen={() => show(x.u.id)} />)}
              </Fragment>
            ))}
          </ul>
        ) : <p className="px-3 py-6 text-muted-foreground">0人</p>}
        {/* 予定のない人を足す。一覧の最後の人の下に置く（画面の下に張り付けない） */}
        <Button variant="outline" className="mt-3 h-12 w-full justify-start rounded-xl px-4 text-base" aria-label="予定のない人を追加" disabled={locked} onClick={choose}><PlusIcon className="size-5" />追加</Button>
      </main>
    </div>
  )
}
mount(<RecordPage />)

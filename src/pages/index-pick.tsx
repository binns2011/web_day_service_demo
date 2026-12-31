import { ChevronLeftIcon, PlusIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { mdw, TODAY, type Half, type User } from "@/lib/records"
import { cn } from "@/lib/utils"
import { OTHER_DAY } from "./index-person"

/* 予定のない人を選ぶ画面（スマホ）。利用者が100人いても探せるように、五十音の行で絞る：
   行を押すと、その行の人だけが名前の順に並ぶ。名前を押したら足して一覧に戻る。人のいない行は押せない */
const KANA = ["あ", "か", "さ", "た", "な", "は", "ま", "や", "ら", "わ"]
/** 名前の頭の字が、五十音のどの行か（濁音・半濁音は元の行。試作の名前はひらがなで始まる。本番ではふりがなで決める） */
const kanaOf = (name: string) => Math.max(0, KANA.filter((k) => k <= name.normalize("NFD")[0]).length - 1)

export function PickPage({ day, users, onPick, onClose }: { day: string; users: User[]; onPick: (u: User, half?: Half) => void; onClose: () => void }) {
  const rows = KANA.map((_, n) => users.filter((u) => kanaOf(u.name) === n).sort((a, b) => a.name.localeCompare(b.name, "ja")))
  const [sel, setSel] = useState(() => Math.max(0, rows.findIndex((r) => r.length > 0)))
  return (
    <div className="mx-auto max-w-xl pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 bg-background px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3">
        <Button variant="ghost" className="-ml-1 h-11 px-2 text-base text-primary" onClick={onClose}><ChevronLeftIcon className="size-5" />一覧</Button>
        <p className={cn("mt-2 ml-1 w-fit text-lg", day === TODAY ? "text-muted-foreground" : OTHER_DAY)}>{mdw(day)}</p>
        <h1 className="ml-1 flex items-center gap-1.5 text-3xl leading-tight font-bold"><PlusIcon className="size-7" />予定のない人を追加</h1>
        <div role="tablist" className="mt-3 grid grid-cols-5 gap-1.5">
          {KANA.map((k, n) => (
            <button key={k} type="button" role="tab" aria-selected={sel === n} disabled={rows[n].length === 0} onClick={() => { setSel(n); scrollTo(0, 0) }}
              className={cn("h-12 cursor-pointer rounded-lg border text-xl font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:border-transparent disabled:font-normal disabled:text-muted-foreground/50",
                sel === n ? "border-transparent bg-primary text-primary-foreground" : "bg-card active:bg-muted")}>{k}</button>
          ))}
        </div>
      </header>
      <main className="px-3">
        {rows[sel].length > 0 ? (
          <ul className="overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
            {rows[sel].map((u) => (
              <li key={u.id} className="border-b last:border-b-0">
                {/* 曜日で時間が違う人は、ふだんの時間が1つに決まらないので、午前か午後を選んで足す */}
                {u.at ? (
                  <div className="flex h-14 items-center gap-2 pr-2 pl-3 text-lg font-bold">
                    <span className="min-w-0 flex-1 truncate">{u.name}</span>
                    {(["am", "pm"] as const).map((h) => <Button key={h} variant="outline" className="h-11 bg-card px-3 text-base" aria-label={`${u.name} ${h === "am" ? "午前" : "午後"}で追加`} onClick={() => onPick(u, h)}><PlusIcon />{h === "am" ? "午前" : "午後"}</Button>)}
                  </div>
                ) : (
                <button type="button" onClick={() => onPick(u)} className="flex h-14 w-full cursor-pointer items-center gap-2 px-3 text-left text-lg font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring hover:bg-foreground/5 active:bg-muted">
                  <span className="min-w-0 flex-1 truncate">{u.name}</span><PlusIcon className="size-5 shrink-0 text-foreground/40" />
                </button>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="px-3 py-6 text-muted-foreground">0人</p>}
      </main>
    </div>
  )
}

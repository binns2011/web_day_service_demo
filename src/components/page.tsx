import { ChevronLeftIcon, ChevronRightIcon, FlaskConicalIcon, HouseIcon, SearchIcon, XIcon } from "lucide-react"
import { StrictMode, useState, type ReactNode } from "react"
import { createRoot } from "react-dom/client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { mn, step, TODAY, useRecords } from "@/lib/records"
import { cn } from "@/lib/utils"
import "@/index.css"

export function mount(page: ReactNode) {
  createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>)
}
/** 試作の印。どの画面にも、これ1つだけ置く */
export const Trial = ({ money }: { money?: boolean }) => <Badge variant={money ? "warn" : "memo"} className="h-auto text-sm"><FlaskConicalIcon />試作・架空のデータ{money && "・金額は見本"}</Badge>

/** 見ている月。パソコンの3画面で同じ月を見続ける */
export function useMonth() {
  const { start } = useRecords()
  const [month, set] = useState(() => sessionStorage.getItem("visit_memo_month") ?? TODAY.slice(0, 7))
  const move = (n: number) => { const m = step(month, n); sessionStorage.setItem("visit_memo_month", m); set(m) }
  return { month, move, first: start.slice(0, 7), last: step(TODAY.slice(0, 7), 1) }
}

/** ホーム（入口のページ）に戻るボタン。画面の移動は、いつもホームからする */
export const HomeLink = ({ className }: { className?: string }) => <Button asChild variant="outline" className={cn("h-10 bg-card text-base", className)}><a href="../index.html"><HouseIcon />ホーム</a></Button>

/** パソコンの画面の外側。ほかの画面へ直接行くタブは置かず、ホームに戻るボタンと、画面の名前だけを出す */
export function DeskPage({ title, month, lead, tools, money, stick, children }: { title: string; month: ReturnType<typeof useMonth>; lead?: ReactNode; tools?: ReactNode; money?: boolean; stick?: boolean; children: ReactNode }) {
  const m = month.month
  return (
    <>
      <header className="flex items-center gap-1 border-b-2 bg-card px-5 py-2">
        <HomeLink />
        <h1 className="ml-3 text-xl font-bold">{title}</h1>
        <span className="ml-auto"><Trial money={money} /></span>
      </header>
      <main className="mx-auto grid max-w-[1500px] gap-4 px-5 py-4 pb-20">
        {/* stick：月の行を、ページを送っても画面の上に残す（高さは 3.5rem。下に続く表の見出しは top-14 で、そのすぐ下に残す） */}
        <div className={cn("flex flex-wrap items-center gap-3", stick && "sticky top-0 z-40 -mx-5 -my-2 h-14 flex-nowrap bg-background px-5")}>
          <Button variant="outline" size="icon-lg" aria-label="前の月" disabled={m <= month.first} onClick={() => month.move(-1)}><ChevronLeftIcon /></Button>
          <strong className="min-w-32 text-center text-xl">{m.slice(0, 4)}年{mn(m)}</strong>
          <Button variant="outline" size="icon-lg" aria-label="次の月" disabled={m >= month.last} onClick={() => month.move(1)}><ChevronRightIcon /></Button>
          {lead}
          <div className="ml-auto flex flex-wrap items-center gap-2">{tools}</div>
        </div>
        {children}
      </main>
      <Toaster position="bottom-center" toastOptions={{ style: { fontSize: "1rem" }, actionButtonStyle: { height: "2rem", fontSize: "1rem", background: "var(--card)", color: "var(--foreground)" } }} />
    </>
  )
}
/** 名前を比べるときの形。名前の間の空白は、あってもなくても当たる */
export const flat = (t: string) => t.normalize("NFKC").replace(/\s/g, "")
/** 利用者を名前で探す欄 */
export function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <label className="relative flex items-center">
      <SearchIcon className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" />
      <input type="text" inputMode="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder="利用者を探す" aria-label="利用者を探す" autoComplete="off"
        className="h-10 w-52 rounded-md border border-input bg-card pr-9 pl-8 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      {value && <button type="button" aria-label="消す" onClick={() => onChange("")} className="absolute right-1 flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><XIcon className="size-4" /></button>}
    </label>
  )
}
/** 表の上に置く、大事な数字。押せるものに見えないように、枠も色の面も付けない */
export function Big({ title, value, main }: { title: string; value: string; main?: boolean }) {
  return <span className="mr-4 flex items-baseline gap-2">{title}<b className={cn("tabular-nums", main ? "text-3xl text-primary" : "text-xl")}>{value}</b></span>
}

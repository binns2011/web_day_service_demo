import { CheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { md } from "@/lib/records"
import { cn } from "@/lib/utils"

/**
 * 「済んだ」の印。状態とボタンを1つにまとめたもの。
 * 空の丸を押すと「✓ 12/30」になり、もう一度押すと空の丸に戻る。まだ押せないときは「—」。
 */
export function Check({ on, date, label, locked, onChange }: {
  on: boolean
  /** 押した日（records.ts の dateOf）。なければ ✓ だけ出る */
  date?: string
  /** 画面には出ない。読み上げと、マウスを置いたときの言葉 */
  label: string
  locked?: boolean
  onChange: (on: boolean) => void
}) {
  if (locked) return <span className="inline-flex h-10 w-24 items-center px-2 text-muted-foreground/60">—</span>
  return (
    <Button type="button" variant="ghost" aria-pressed={on} aria-label={on && date ? `${label} ${md(date)}` : label} title={label}
      className="h-10 w-24 justify-start gap-2 px-2 text-base tabular-nums" onClick={() => onChange(!on)}>
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")}>
        {on && <CheckIcon className="size-4" strokeWidth={3} />}
      </span>
      {on && date && md(date)}
    </Button>
  )
}

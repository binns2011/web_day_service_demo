import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { D, memoOf, USERS, W, type Item } from "@/lib/records"
import { cn } from "@/lib/utils"

/* 変更点の一覧（「変更点」の画面が使う） */

/** 変更点の札の色。表のマスと同じ：休み＝赤、追加＝緑、変更＝オレンジ */
const KIND: Record<string, string> = { 休み: "bg-off text-off-foreground", 追加: "bg-ok text-ok-foreground", 変更: "bg-warn text-warn-foreground" }
const CHIP = "rounded-md px-2.5 text-base leading-7 font-bold whitespace-nowrap"
/** 変更点の一覧（今月の、予定と違った日）。1人の1日で1行。起きたことをそのまま札で出す（休み・追加・「入浴 なし」「午後 あり」）。直す指示の言葉は書かない。メモがあれば、同じ行に出す。
    利用者ごと（名前の順）、同じ人の中は日の順。同じ人が続く行は、名前を1回だけ出す。追加の日は、比べる予定がないので、その日にあった項目を全部出す。 見るだけで、押せる所はない */
export function FixTable({ list }: { list: Item[] }) {
  return (
    <Card className="py-0">
      <Table className="text-lg tabular-nums [&_td]:px-4 [&_td]:py-1.5 [&_th]:px-4 [&_th]:text-sm">
        <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="w-48">利用者</TableHead><TableHead className="w-28">日</TableHead><TableHead>変更点</TableHead></TableRow></TableHeader>
        <TableBody>
          {list.map((i, n) => {
            const first = list[n - 1]?.uid !== i.uid, memo = memoOf(i.d, i.uid)
            return (
              <TableRow key={i.id} data-item={i.id} className={cn("hover:bg-transparent", first && n > 0 && "border-t-2 border-t-input")}>
                <TableCell className="font-bold">{first && USERS[i.uid].name}</TableCell>
                <TableCell><b className="text-xl">{+i.d.slice(8)}日</b><span className="ml-1 text-sm text-muted-foreground">{W[D(i.d).getDay()]}</span></TableCell>
                <TableCell className="whitespace-normal">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {i.todo.length ? i.todo.map((t) => <b key={t.what} className={cn(CHIP, KIND.変更)}>{t.what} {t.has ? "あり" : "なし"}</b>) : <b className={cn(CHIP, KIND[i.label])}>{i.label}</b>}
                    {i.has.length > 0 && <b className="whitespace-nowrap">{i.has.join("・")}</b>}
                    {memo && <span className="ml-1 text-base text-muted-foreground">{memo.trim().split("\n").join(" ")}</span>}
                  </span>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

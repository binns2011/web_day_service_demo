import { CheckIcon, PrinterIcon, TriangleAlertIcon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { Check } from "@/components/check"
import { Big, DeskPage, mount, useMonth } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { billOf, MEAL, NO_MONEY, yen } from "@/lib/money"
import { D, dateOf, md, mn, rk, setBill, TODAY, useRecords, USERS } from "@/lib/records"

/* 利用者への請求（パソコン）。見た目だけ。利用者負担は、国保連への請求と同じ見本から取る */
const jp = (m: string) => `${m.slice(0, 4)}年${mn(m)}`
const jpDay = (k: string) => { const d = D(k); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` }
const print = () => toast("試作なので印刷しません")

function InvoicePage() {
  const { bills } = useRecords()
  const nav = useMonth(), month = nav.month
  const [open, setOpen] = useState<number | null>(null)
  const rows = USERS.map((u) => { const key = rk(month, u.id); return { u, b: billOf(u.id), key, st: bills[key] ?? {} } })
  const ok = rows.filter((r) => r.b.total !== null), blank = rows.length - ok.length
  const sum = (f: (r: (typeof rows)[number]) => number) => ok.reduce((n, r) => n + f(r), 0)
  const total = sum((r) => r.b.total!)

  return (
    <DeskPage title="利用者への請求" month={nav} money tools={<>
      <Big main title="合計" value={yen(total)} /><Big title="請求書" value={`${ok.filter((r) => r.st.sent).length}/${ok.length}`} /><Big title="入金" value={`${ok.filter((r) => r.st.paid).length}/${ok.length}`} />
      <Button size="lg" onClick={print}><PrinterIcon />請求書をまとめて印刷</Button>
    </>}>
      <Card className="py-0">
        <Table className="text-base tabular-nums [&_td]:px-4 [&_th]:px-4">
          <TableHeader><TableRow><TableHead>利用者</TableHead><TableHead className="text-right">利用者負担</TableHead><TableHead className="text-right">食費など</TableHead><TableHead className="bg-secondary text-right">合計</TableHead><TableHead className="w-36 pl-8!">請求書</TableHead><TableHead className="w-36">入金</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map(({ u, b, key, st }) => {
              const none = b.total === null
              return (
                <TableRow key={u.id} data-uid={u.id}>
                  {/* 請求書を作れない人の名前は、押せない文字にする */}
                  <TableCell>{none ? <span className="px-3">{u.name}</span> : <Button variant="outline" className="h-10 min-w-40 justify-start px-3 text-base" onClick={() => setOpen(u.id)}>{u.name}</Button>}</TableCell>
                  <TableCell className="text-right">{b.money ? yen(b.money.self) : <span className="inline-flex items-center gap-1.5 text-off-foreground"><TriangleAlertIcon className="size-4" />{NO_MONEY}</span>}</TableCell>
                  <TableCell className="text-right">{yen(b.extra)}</TableCell>
                  <TableCell className="bg-secondary text-right text-xl font-bold">{none ? <span className="font-normal text-muted-foreground/60">—</span> : yen(b.total!)}</TableCell>
                  <TableCell className="pl-6!">
                    {st.paid ? <Kept date={dateOf("sent", key)} />
                      : <Check on={!!st.sent} date={dateOf("sent", key)} label={`${u.name} 請求書を出した`} locked={none} onChange={(on) => setBill(key, { sent: on })} />}
                  </TableCell>
                  <TableCell className="pl-2!"><Check on={!!st.paid} date={dateOf("paid", key)} label={`${u.name} 入金した`} locked={none || !st.sent} onChange={(on) => setBill(key, { ...st, paid: on })} /></TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          <TableFooter><TableRow><TableCell className="pl-7!">合計{blank > 0 && `（${blank}人を除く）`}</TableCell><TableCell className="text-right">{yen(sum((r) => r.b.money!.self))}</TableCell><TableCell className="text-right">{yen(sum((r) => r.b.extra))}</TableCell><TableCell className="bg-secondary text-right text-xl font-bold">{yen(total)}</TableCell><TableCell colSpan={2} /></TableRow></TableFooter>
        </Table>
      </Card>

      <Dialog open={open !== null} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent showCloseButton={false} aria-describedby={undefined} className="top-[4dvh] max-h-[92dvh] translate-y-0 overflow-y-auto bg-background p-5 text-base sm:max-w-3xl">
          {open !== null && (
            <Tabs defaultValue="invoice" className="gap-4">
              <div className="flex items-center gap-2">
                <DialogTitle className="sr-only">{USERS[open].name}</DialogTitle>
                <TabsList className="mr-auto h-11!"><TabsTrigger value="invoice" className="px-6 text-base">請求書</TabsTrigger><TabsTrigger value="receipt" className="px-6 text-base">領収書</TabsTrigger></TabsList>
                <Button size="lg" onClick={print}><PrinterIcon />印刷</Button>
                <Button variant="outline" size="lg" onClick={() => setOpen(null)}>閉じる</Button>
              </div>
              <TabsContent value="invoice"><Paper id={open} month={month} /></TabsContent>
              <TabsContent value="receipt"><Paper receipt id={open} month={month} /></TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </DeskPage>
  )
}

/** 入金の印が付いている間の、請求書の印。押せないので、丸を付けずに文字だけにする。場所は Check とそろえる */
const Kept = ({ date }: { date?: string }) => (
  <span className="inline-flex h-10 w-24 items-center gap-2 px-2"><span className="grid size-6 shrink-0 place-items-center text-primary"><CheckIcon aria-label="請求書を出した" className="size-4" strokeWidth={3} /></span>{date && md(date)}</span>
)

/** 請求書・領収書の見た目（紙の感じ） */
function Paper({ receipt, id, month }: { receipt?: boolean; id: number; month: string }) {
  const b = billOf(id), money = b.money!, key = rk(month, id)
  const paid = dateOf("paid", key)
  const row = (name: string, note: ReactNode, n: number | null, sub?: boolean) => (
    <tr key={name} className={sub ? "" : "border-t"}>
      <td className={sub ? "py-1.5 pl-6" : "py-2.5 font-bold"}>{name}</td><td className="text-sm text-muted-foreground">{note}</td><td className="text-right">{n !== null && yen(n)}</td>
    </tr>
  )
  return (
    <article className="relative overflow-hidden rounded-md border bg-card p-10 text-base tabular-nums">
      <span aria-hidden className="pointer-events-none absolute inset-0 grid -rotate-12 place-items-center text-8xl font-bold text-foreground/5">見本</span>
      <h2 className="text-center text-2xl font-bold tracking-[0.5em] indent-[0.5em]">{receipt ? "領収書" : "請求書"}</h2>
      <div className="mt-6 flex items-end justify-between">
        <div><p className="text-xl font-bold">{USERS[id].name} 様</p><p className="mt-1">{jp(month)}ご利用分</p></div>
        <div className="text-right text-sm"><p>{receipt ? `領収日　${paid ? jpDay(paid) : "入金前"}` : `発行日　${jpDay(dateOf("sent", key) ?? TODAY)}`}</p><p className="mt-1">（事業所名・住所・電話番号）</p></div>
      </div>
      <p className="my-6 flex items-baseline justify-between border-y-2 border-foreground/60 py-3 text-lg font-bold">{receipt ? "領収金額" : "お支払い金額"}<span className="text-4xl">{yen(b.total!)}</span></p>
      <table className="w-full border-b">
        <tbody>
          {row("介護保険の対象の額", `総額 ${yen(money.total)} − 保険分 ${yen(money.insured)}`, money.self)}
          {row("食事の費用", b.meals > 0 && `${yen(MEAL)} × ${b.meals}回`, b.meal)}
          {row("そのほかの費用", null, b.others.length ? null : 0)}
          {b.others.map(([name, n]) => row(name, null, n, true))}
        </tbody>
      </table>
      {receipt && <p className="mt-6 flex justify-between border px-4 py-2.5"><span>医療費控除の対象になる額</span><b>{yen(b.medical)}</b></p>}
    </article>
  )
}
mount(<InvoicePage />)

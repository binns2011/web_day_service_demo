import { ChevronDownIcon, ChevronRightIcon, FileDownIcon, RefreshCwIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react"
import { Fragment, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { Check } from "@/components/check"
import { Big, DeskPage, mount, useMonth } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { LEVEL, moneyOf, NO_MONEY, num, yen, type Money } from "@/lib/money"
import { counts, dateOf, items, mdw, rk, setChecked, useRecords, USERS, type Item } from "@/lib/records"
import { cn } from "@/lib/utils"

/* 国保連への請求（パソコン）。見た目だけ。主役は保険分。内訳と理由は、行を押したときに出す */
function BillPage() {
  const { checked } = useRecords()
  const nav = useMonth(), month = nav.month
  const [open, setOpen] = useState<number | null>(null)
  const all = items(month)
  const rows = USERS.map((u) => {
    const mine = all.filter((i) => i.uid === u.id), real = counts(u.id, month).real, key = rk(month, u.id)
    // 確認したときの回数と記録。あとで変わったら、確認は外れる
    const sig = JSON.stringify([real, mine.map((i) => i.sig)]), old = checked[key], money = moneyOf(u.id)
    return { u, real, key, sig, money, mine, on: !!money && old === sig, old: money && old && old !== sig ? old : null }
  })
  const priced = rows.filter((r) => r.money)

  return (
    <DeskPage title="国保連への請求" month={nav} money tools={<>
      <Big main title={`保険分（${priced.length}人）`} value={yen(priced.reduce((n, r) => n + r.money!.insured, 0))} />
      <Big title="確認" value={`${rows.filter((r) => r.on).length}/${rows.length}`} />
      <Button size="lg" onClick={() => toast("試作なので作りません")}><FileDownIcon />請求CSVを作る</Button>
    </>}>
      <Card className="py-0">
        <Table className="text-base tabular-nums [&_td]:px-4 [&_th]:px-4">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>利用者</TableHead><TableHead className="text-right">回数</TableHead><TableHead className="min-w-44 text-right">保険分</TableHead><TableHead className="pl-10!">確認</TableHead><TableHead className="w-full"><span className="sr-only">注意</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ u, real, key, sig, money, mine, on, old }) => {
              const shown = open === u.id
              return (
                <Fragment key={u.id}>
                  <TableRow data-uid={u.id} className={cn("cursor-pointer", shown && "border-b-0")} onClick={() => setOpen(shown ? null : u.id)}>
                    <TableCell>
                      <Button variant="ghost" className="-ml-2 px-2 text-base font-semibold hover:bg-transparent" aria-expanded={shown}>
                        {shown ? <ChevronDownIcon /> : <ChevronRightIcon />}{u.name}<span className="text-sm font-normal text-muted-foreground">{LEVEL(u.id)}</span>
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">{real}</TableCell>
                    <TableCell className="text-right text-xl font-bold">{money ? yen(money.insured) : <span className="font-normal text-muted-foreground/60">—</span>}</TableCell>
                    <TableCell className="cursor-default py-1 pl-8!" onClick={(e) => e.stopPropagation()}>
                      <Check on={on} date={dateOf("checked", key)} label={`${u.name} 確認`} locked={!money} onChange={(v) => setChecked(key, v ? sig : null)} />
                    </TableCell>
                    <TableCell>
                      <span className="flex gap-6">
                        {!money && <Note icon={TriangleAlertIcon} off>金額なし</Note>}
                        {old && <Note icon={RefreshCwIcon} off>記録が変わった</Note>}
                      </span>
                    </TableCell>
                  </TableRow>
                  {shown && (
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell colSpan={5} className="pt-1 pb-5 pl-12! whitespace-normal">
                        <div className="grid gap-4">
                          {money ? <Breakdown money={money} /> : <Note icon={TriangleAlertIcon} off>{NO_MONEY}</Note>}
                          {old && <Changed old={old} real={real} mine={mine} />}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </DeskPage>
  )
}

/** 注意の印。押せるものに見えないように、面も枠も付けない */
function Note({ icon: Icon, off, children }: { icon: LucideIcon; off?: boolean; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 text-base font-semibold whitespace-nowrap", off ? "text-off-foreground" : "text-warn-foreground")}><Icon className="size-4.5 shrink-0" />{children}</span>
}

/** 内訳。左から計算の順 */
function Breakdown({ money }: { money: Money }) {
  const list: [string, string, string?][] = [
    ["基本", num(money.base)], ["加算", num(money.add), money.add ? money.rate : undefined], ["単位数", num(money.base + money.add)],
    ["総額", yen(money.total)], ["保険分", yen(money.insured), `${100 - money.share * 10}%`], ["利用者負担", yen(money.self), `${money.share}割`],
  ]
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      {list.map(([name, value, rate]) => (
        <div key={name}><dt className="text-sm text-muted-foreground">{name}{rate && <span className="ml-1.5">{rate}</span>}</dt><dd className="text-lg font-bold">{value}</dd></div>
      ))}
    </dl>
  )
}

/** 確認したあとに変わった所 */
function Changed({ old, real, mine }: { old: string; real: number; mine: Item[] }) {
  const [was, sigs] = JSON.parse(old) as [number, string[]]
  const added = mine.filter((i) => !sigs.includes(i.sig))
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-off-foreground">
      <RefreshCwIcon className="size-4.5" />
      {was !== real && <b>回数 {was} → {real}</b>}
      {added.map((i) => <span key={i.id}>{mdw(i.d)}　<b>{i.label}</b>　{i.short}</span>)}
      {was === real && !added.length && <b>変更 {sigs.length} → {mine.length}</b>}
    </div>
  )
}
mount(<BillPage />)

import { useState } from "react"

import { FixTable } from "@/components/fix-table"
import { DeskPage, flat, mount, SearchBox, useMonth } from "@/components/page"
import { items, USERS } from "@/lib/records"

/* 変更点（パソコン）。スマホで記入された、予定と違った日の一覧。見るだけで、ここでは何も直せない */
function ChangesPage() {
  const nav = useMonth(), [q, setQ] = useState(""), word = flat(q)
  const list = items(nav.month).filter((i) => flat(USERS[i.uid].name).includes(word))
  return (
    <DeskPage title="変更点" month={nav} stick lead={<span className="ml-3 text-lg font-bold tabular-nums">{list.length}件</span>} tools={<SearchBox value={q} onChange={setQ} />}>
      {list.length ? <FixTable list={list} /> : <p className="py-16 text-center text-lg text-muted-foreground">{word ? "当てはまる変更点がありません" : "変更点はありません"}</p>}
    </DeskPage>
  )
}
mount(<ChangesPage />)

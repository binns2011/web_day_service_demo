import { USERS } from "@/lib/records"

/* 金額は固定の見本（計算例）。記録を変えても動かない。2つの請求の画面は、必ずここから取る */
export type Money = { base: number; rate: string; share: number; add: number; total: number; insured: number; self: number }
const m = (base: number, rate: string, share: number, add: number, total: number, insured: number, self: number): Money => ({ base, rate, share, add, total, insured, self })
const EX = {
  a: m(3328, "10.5%", 1, 349, 37762, 33985, 3777),
  b: m(3346, "10.5%", 1, 351, 37968, 34171, 3797),
  c: m(6480, "10.5%", 1, 680, 73533, 66179, 7354),
  d: m(3328, "12.7%", 2, 423, 38522, 30817, 7705),
  e: m(1798, "10.5%", 1, 189, 20406, 18365, 2041),
  f: m(3621, "10.5%", 1, 380, 41090, 36981, 4109),
  g: m(1544, "なし", 1, 0, 15856, 14270, 1586),
}
const WHO = [EX.c, EX.b, EX.a, EX.c, EX.d, EX.e, EX.f, EX.b, EX.g, null, EX.a, EX.b]
/* 見本の金額は12人分。利用者はそれより多いので、順にくり返して当てる（人の区分や回数とは合わせていない） */
const N = WHO.length
export const moneyOf = (id: number): Money | null => WHO[id % N]
export const NO_MONEY = "負担割合が不明"

/* 食費などは、架空の数字 */
export const MEAL = 600
const MEALS = [13, 14, 0, 22, 10, 8, 9, 13, 0, 14, 18, 13]
const OTHERS: Record<number, [string, number][]> = {
  0: [["おむつ代", 450]],
  3: [["おむつ代", 900], ["行事の材料費", 300]],
  6: [["行事の材料費", 300]],
  10: [["おむつ代", 600]],
}
/** 医療費控除の対象になる人の例（ケアプランに医療系のサービスがある人だけ） */
const MEDICAL = [7]
export function billOf(id: number) {
  const money = moneyOf(id)
  const meals = MEALS[id % N]
  const others = OTHERS[id % N] ?? []
  const extra = meals * MEAL + others.reduce((n, o) => n + o[1], 0)
  return {
    money, meals, meal: meals * MEAL, others, extra,
    total: money ? money.self + extra : null,
    medical: money && MEDICAL.includes(id % N) ? money.self : 0,
  }
}
export const yen = (n: number) => n.toLocaleString("ja-JP") + "円"
export const num = (n: number) => n.toLocaleString("ja-JP")
export const LEVEL = (id: number) => USERS[id].type === "A6" ? (id % 2 ? "要支援1" : "要支援2") : { "78": "要介護", A7: "サービスA" }[USERS[id].type]

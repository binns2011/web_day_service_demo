import { useSyncExternalStore } from "react"
import { startSync } from "./sync"

/* 利用者・予定・記録。名前もデータも架空。同期のサーバー（tools/server.mjs）から開いたときだけ、記録をそこへ送る */
/** s・e はふだんの時間。at＝曜日で時間が違う人の、曜日ごとの時間 */
export type User={id:number;name:string;dow:number[];s:string;e:string;at?:Record<number,[string,string]>;bath:boolean;go:boolean;back:boolean;type:"78"|"A6"|"A7"}
/** 予定と変わったこと。off=休み、mode=午前だけ・午後だけ・予定より長い、no〜=予定にあったが今日はない、add〜=予定になかったが今日はあった */
export type Rec={off?:boolean;mode?:"am"|"pm"|"time"|null;s?:string;e?:string;nobath?:boolean;nogo?:boolean;noback?:boolean;addbath?:boolean;addgo?:boolean;addback?:boolean}
type Base={s:string;e:string;bath:boolean;go:boolean;back:boolean}
/** 予定のない日に来た記録（追加） */
export type Add=Base
export type Entry={u:User;kind:"reg"|"add";base:Base;r:Rec|null;a?:Add}
/** 予定と違った項目。what=項目（午前・入浴など）、has=その日にあったか。起きたことをそのまま言う */
export type Todo={what:string;has:boolean};
/** todo=予定と違った項目（変更の日）、has=その日にあった項目の全部（追加の日。比べる予定がないため） */
export type Item={key:string;uid:number;id:string;sig:string;d:string;label:string;short:string;lines:string[];cells:string[];todo:Todo[];has:string[]}

export const W='日月火水木金土';
// 架空の人（60人。名字は草木の名前）。1日に来る人は18人以下。名前の順に並べて、その順に id を振る。dow は来る曜日（0=日）。最後は、曜日で時間が違う人の、曜日ごとの時間。type は 78=要介護、A6=要支援（通所介護相当）、A7=サービス A
export const USERS:User[]=([
 ['さくら 花子',[1,3,5],'9:00','16:00',1,1,1],
 ['もみじ 太郎',[2,4,6],'9:00','16:00',1,1,1],
 ['すみれ 春江',[1,3],'9:00','12:00',0,1,1,'78',{1:['9:00','12:00'],3:['9:00','16:00']}],
 ['けやき 一郎',[1,2,3,4,5],'9:00','16:00',1,1,1],
 ['つばき 和子',[3,6],'9:00','16:00',1,0,0],
 ['ひのき 正雄',[2,5],'9:00','16:00',0,1,1,'A6'],
 ['あやめ 静江',[1,4],'9:00','16:00',1,1,1,'A6'],
 ['くるみ 良子',[3,5,6],'9:00','16:00',1,1,0],
 ['いちょう 清',[2],'13:00','16:00',0,1,1,'A7'],
 ['なずな 文子',[1,3,4],'9:00','16:00',1,1,1],
 ['かえで 茂',[2,3,5,6],'9:00','16:00',0,0,0],
 ['すずらん 千代',[4,5,6],'9:00','16:00',1,1,1],
 ['あおい 和夫',[3,4],'9:00','16:00',1,1,1],
 ['あかね 健二',[1,5,6],'9:00','16:00',1,1,1],
 ['あさがお 八重',[3,6],'9:00','16:00',1,1,1],
 ['あざみ 博',[2,5],'9:00','16:00',1,1,1],
 ['あんず トミ',[4],'9:00','16:00',1,1,1],
 ['いぶき すえ',[5],'13:00','16:00',0,1,1,'A7'],
 ['えのき 弘',[2],'9:00','16:00',1,1,0,'A6'],
 ['おもと 幸子',[2,4],'9:00','16:00',1,0,0,'A6'],
 ['かりん 清一',[1,2],'9:00','16:00',1,1,1],
 ['ききょう 絹江',[2,3,5],'9:00','16:00',1,1,1],
 ['くぬぎ ハル',[3],'9:00','16:00',1,1,1],
 ['こでまり 喜代',[6],'9:00','12:00',1,1,1],
 ['こぶし キヨ',[1],'9:00','16:00',1,1,1],
 ['さつき 澄江',[1,2],'9:00','16:00',1,1,1],
 ['さざんか 光子',[6],'9:00','12:00',0,1,1,'A7'],
 ['しおん 芳江',[3],'9:00','12:00',1,1,1,'A6'],
 ['しらかば 正',[1],'9:00','16:00',0,1,1],
 ['すすき 久子',[5],'9:00','16:00',1,1,0],
 ['そてつ 栄一',[4,6],'9:00','12:00',1,0,0],
 ['たんぽぽ 照子',[1,2],'9:00','16:00',1,1,1],
 ['つくし 豊',[3],'9:00','16:00',1,1,1,'A6'],
 ['つつじ 昇',[2],'9:00','16:00',0,1,1],
 ['つゆくさ 繁',[5],'9:00','16:00',1,1,1],
 ['とちのき 美代',[5],'9:00','16:00',1,0,0],
 ['なつめ 富江',[1],'9:00','16:00',1,0,0],
 ['なでしこ 義雄',[6],'9:00','16:00',1,1,1],
 ['なのはな 辰雄',[1,2],'9:00','12:00',1,1,1,'78',{1:['9:00','12:00'],2:['13:00','16:00']}],
 ['にれ 武',[5],'9:00','16:00',1,1,1],
 ['ねむ 道子',[4,6],'9:00','16:00',1,1,1,'A6'],
 ['のぎく 実',[4],'9:00','16:00',0,0,0],
 ['ひいらぎ 初江',[2,4],'9:00','12:00',0,1,1,'78',{2:['9:00','12:00'],4:['13:00','16:00']}],
 ['ひまわり 敏子',[3,4,6],'9:00','12:00',0,1,1,'A7'],
 ['ふよう 修',[6],'9:00','16:00',1,1,1,'A6'],
 ['ほおずき 勝',[1,2],'9:00','16:00',0,1,0],
 ['はまなす 節子',[5],'9:00','12:00',1,1,1],
 ['まゆみ 稔',[3],'9:00','12:00',1,0,0],
 ['みつば 信子',[6],'9:00','16:00',1,1,1],
 ['むくげ 守',[2],'9:00','16:00',1,1,1,'A6'],
 ['もくれん 孝',[4],'9:00','16:00',0,1,1],
 ['やまぶき 三郎',[1,3],'13:00','16:00',0,1,1,'A6'],
 ['ゆず 京子',[6],'9:00','16:00',0,1,1],
 ['よもぎ フミ',[5],'9:00','16:00',1,1,1,'A6'],
 ['りんどう ミツ',[3,4],'9:00','16:00',0,1,1,'A6'],
 ['れんげ 昭',[1,5],'9:00','16:00',1,0,0],
 ['りんご 忠',[4],'13:00','16:00',0,1,1],
 ['わらび 勇',[2,6],'9:00','16:00',0,0,0],
 ['わかば 進',[3,5],'9:00','12:00',0,0,0,'A7',{3:['9:00','12:00'],5:['13:00','16:00']}],
 ['わたすげ 貞子',[1,4],'9:00','16:00',1,1,1],
] as [string,number[],string,string,number,number,number,User['type']?,User['at']?][]).sort((a,b)=>a[0].localeCompare(b[0],'ja')).map((u,id)=>({id,name:u[0],dow:u[1],s:u[2],e:u[3],bath:!!u[4],go:!!u[5],back:!!u[6],type:u[7]||'78',at:u[8]}));

export const p2=(n:number)=>String(n).padStart(2,'0');
const key=(d:Date)=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
export const D=(k:string)=>{const[a,b,c]=k.split('-').map(Number);return new Date(a,b-1,c)};
export const shift=(k:string,n:number)=>{const d=D(k);d.setDate(d.getDate()+n);return key(d)};
export const md=(k:string)=>{const d=D(k);return `${d.getMonth()+1}/${d.getDate()}`};
export const mdw=(k:string)=>`${md(k)}（${W[D(k).getDay()]}）`;
export const mins=(t:string)=>{const[h,m]=t.split(':');return +h*60+ +m};
export const rk=(d:string,u:number)=>d+'|'+u;

const now=key(new Date());
export const TODAY=D(now).getDay()===0?shift(now,1):now; // 日曜は架空の予定がないので、月曜として始める
export const MIN=shift(TODAY,-7),MAX=shift(TODAY,41);

export const STORE='visit_memo_v9';
type Bill={sent?:boolean;paid?:boolean};
let recs:Record<string,Rec>={},adds:Record<string,Add>={},memos:Record<string,string>={},checked:Record<string,string>={},bills:Record<string,Bill>={},when:Record<string,string>={},start=TODAY;
/* 記録は、同じブラウザーの中のほかの画面と共通（localStorage）。同期のサーバーから開いたときは、ほかの端末とも共通（sync.ts） */
const pack=()=>JSON.stringify({recs,adds,memos,checked,bills,when,start});
let version=0;
const subs=new Set<()=>void>();
const bump=()=>{version++;subs.forEach(f=>f())};
function keep(){const s=pack();try{if(localStorage.getItem(STORE)!==s)localStorage.setItem(STORE,s)}catch{/* 保存できなくても、画面の中では動く */}}
let notify=()=>{};
function save(){keep();notify()}
function load(){
  try{const s=JSON.parse(localStorage.getItem(STORE)||'null');if(!s?.recs)return false;({recs,adds,checked,bills,start,when={},memos={}}=s);return true}catch{return false}
}
addEventListener('storage',e=>{if(e.key===STORE&&load()){bump();notify()}});
addEventListener('pageshow',e=>{if(e.persisted&&load())bump()});
/** 記録が変わったら描き直す */
export function useRecords(){
  useSyncExternalStore(f=>{subs.add(f);return()=>subs.delete(f)},()=>version);
  return{recs,start,bills,checked};
}
/* 「元に戻す」のために、この画面で記録を変える直前の写しを渡す（「実績の編集」が使う）。ほかの画面・ほかのタブで変えた分は渡さない */
let watch:((before:string,memoOnly:boolean)=>void)|null=null,depth=0;
export const watchChanges=(f:typeof watch)=>{watch=f};
export function commit(f:()=>void){
  const b=watch&&!depth?pack():null;
  depth++;try{f()}finally{depth--}
  if(b!==null&&pack()!==b)watch?.(b,JSON.stringify({...JSON.parse(b),memos})===pack());
  save();bump();
}
/* 「済んだ」の印を押した日。押したときに入り、取り消すと消える */
type Mark='checked'|'sent'|'paid';
const stamp=(m:Mark,k:string,on:boolean)=>{const w=`${m}:${k}`;if(!on)delete when[w];else when[w]??=key(new Date())};
/** 印を押した日（2026-12-30 の形）。rk(month, uid) で引く */
export const dateOf=(m:Mark,k:string):string|undefined=>when[`${m}:${k}`];
export const setChecked=(k:string,sig:string|null)=>commit(()=>{if(sig)checked[k]=sig;else delete checked[k];stamp('checked',k,false);stamp('checked',k,!!sig)});
export const setBill=(k:string,b:Bill)=>commit(()=>{bills[k]=b;stamp('sent',k,!!b.sent);stamp('paid',k,!!b.paid)});
export const resetAll=()=>commit(reset);
/* その日のその人のメモ（決まった項目のほかのこと）。休みにしても、追加を取り消しても残る */
export const memoOf=(d:string,uid:number)=>memos[rk(d,uid)]||'';
export const setMemo=(d:string,uid:number,t:string)=>commit(()=>{if(t.trim())memos[rk(d,uid)]=t;else delete memos[rk(d,uid)]});
// 見本の記録（前の日まで 45 日分）
function reset(){
  recs={};adds={};memos={};checked={};bills={};when={};start=shift(TODAY,-45);kept.clear();keptAdd.clear();
  const days:string[]=[];
  for(let i=1;i<=45;i++){const d=shift(TODAY,-i);if(entries(d).length)days.push(d)}
  // 同じ人に偏らないように、記録の少ない人から選ぶ。合う人がいなければ前の日を探す
  const used=(u:User)=>[...Object.keys(recs),...Object.keys(adds)].filter(k=>k.endsWith('|'+u.id)).length;
  const least=(l:User[])=>l.sort((a,b)=>used(a)-used(b))[0];
  const put=(d:string,test:(u:User)=>boolean,make:(u:User)=>Rec,memo?:string)=>{
    for(let i=days.indexOf(d);i>=0&&i<days.length;i++){
      const u=least(entries(days[i]).filter(x=>x.kind==='reg'&&!x.r&&test(x.u)).map(x=>x.u));
      if(u){const k=rk(days[i],u.id);recs[k]=make(u);if(memo)memos[k]=memo;return}
    }
  };
  const long=(u:User)=>!halfOf(u.s,u.e),any=()=>true,OFF=()=>({off:true});
  const cross=days.find(d=>d.slice(0,7)<TODAY.slice(0,7));
  if(cross)put(cross,long,OFF);
  put(days[1],long,OFF,'家族から電話。通院のため');
  put(days[2],u=>u.bath&&u.type==='78',()=>({nobath:true}),'微熱のため入浴は見合わせ');
  put(days[4],u=>long(u)&&u.bath,u=>({mode:'am',s:u.s,e:NOON,nobath:true}));
  put(days[5],u=>u.type==='A6',OFF);
  put(days[7],u=>!u.bath&&u.type==='78',()=>({addbath:true}),'本人の希望で入浴');
  put(days[9],long,OFF);
  put(days[11],u=>u.go&&u.back,()=>({noback:true}),'帰りは家族が迎え');
  put(days[12],u=>u.type==='A7',()=>({nogo:true,noback:true}));
  put(days[15],u=>u.type==='A6'&&u.bath,()=>({nobath:true}));
  put(days[19],any,OFF);
  put(days[21],u=>halfOf(u.s,u.e)==='am',u=>({mode:'time',s:u.s,e:DAY_E}));
  put(days[23],u=>!u.go&&!u.back,()=>({addgo:true,addback:true}));
  put(days[27],long,u=>({mode:'pm',s:ONE,e:u.e}));
  put(days[30],any,OFF);
  const extra=(d:string)=>{
    const u=least(USERS.filter(u=>!u.at&&!find(d,u.id)&&long(u)));
    if(u)applyAdd(d,u.id,usual(u));
  };
  extra(days[13]);extra(days[17]);extra(days[6]);extra(days[24]);
  // 人数に合わせて足す分
  put(days[6],long,OFF);
  put(days[8],u=>u.bath,()=>({nobath:true}));
  put(days[10],u=>halfOf(u.s,u.e)==='pm',OFF,'家族の都合で休み');
  put(days[14],u=>u.go&&u.back,()=>({nogo:true}),'朝は家族が送ってきた');
  put(days[16],long,OFF);
  put(days[18],u=>!u.bath&&long(u),()=>({addbath:true}));
  put(days[20],u=>u.type==='A6',OFF);
  put(days[22],u=>long(u)&&u.bath,()=>({nobath:true}),'皮ふの赤みがあり、入浴は見合わせ');
  put(days[25],long,OFF);
  put(days[28],u=>u.go&&u.back,()=>({noback:true}));
  // 3つ変わった日と、長いメモ
  put(days[3],u=>long(u)&&u.bath&&u.back,u=>({mode:'am',s:u.s,e:NOON,nobath:true,noback:true}),'昼前に「少し疲れた」と話があり、家族に電話で相談した。午後は休んで帰ることになり、入浴はやめて、昼食のあと家族が車で迎えに来た。次に来る日は、様子を見てふだんどおりの予定。');
  // 土曜に休みと変更が重なる日。次の日曜には、予定のない人が来た
  const sat=days.find(d=>D(d).getDay()===6&&d<shift(TODAY,-2));
  if(sat){put(sat,long,OFF);put(sat,long,OFF,'法事のため');put(sat,u=>u.bath,()=>({nobath:true}));extra(shift(sat,1))}
}
/* ---- 試作用（デモで見せるための道具。仕事の機能ではない） ---- */
/** 今の記録の写し。restore に渡すと、その時点に戻る */
export const snapshot=()=>pack();
/** 記録が写し p だったとしたら、を読む（画面も保存も変えない）。取り消す前に「戻すとこうなる」を言葉にするのに使う */
export function peek<T>(p:string,f:()=>T):T{
  const set=(q:string)=>{({recs,adds,checked,bills,start,when={},memos={}}=JSON.parse(q))},cur=pack();
  set(p);try{return f()}finally{set(cur)}
}
export const restore=(p:string)=>commit(()=>{({recs,adds,checked,bills,start,when={},memos={}}=JSON.parse(p));kept.clear();keptAdd.clear()});
/** 記録をすべて消して、全員を予定どおりにする（休み・変更・追加・メモ） */
export const clearAll=()=>commit(()=>{recs={};adds={};memos={};kept.clear();keptAdd.clear()});
// 架空の、ありそうな短いメモ
const MEMOS={
  off:['家族から電話。通院のため','発熱のため休み','家族の都合で休み','法事のため','体調がすぐれず、様子を見る','ショートステイを利用'],
  bath:['微熱のため入浴は見合わせ','皮ふの赤みがあり、入浴は見合わせ','本人の希望で入浴なし','血圧が高めのため、清拭にした'],
  addbath:['本人の希望で入浴','家族の頼みで入浴'],
  ride:['帰りは家族が迎え','朝は家族が送ってきた','通院の帰りに、家族と来た'],
  half:['午後は通院のため早退','昼前に疲れた様子があり、家族と相談して早退','家族の頼みで、午後までいた'],
  add:['家族の都合で、予定のない日に利用','前の休みの分を、この日に利用'],
  note:['昼食を半分残した','歩くときにふらつきあり。家族に伝えた','新しい薬が始まったと家族から聞いた','つめを切った','次の受診は来週の火曜'],
};
/** その月の記録を、ランダムに作り直す（押すたびに違う）。作るのは前の日まで（先の月は、月の全部）。その月の前の記録・メモは消す */
export function randomMonth(m:string){commit(()=>{
  const drop=(o:Record<string,unknown>)=>Object.keys(o).forEach(k=>{if(k.slice(0,7)===m)delete o[k]});
  drop(recs);drop(adds);drop(memos);kept.clear();keptAdd.clear();
  const R=Math.random,pick=<T,>(l:T[])=>l[Math.floor(R()*l.length)],memo=(k:string,l:string[],p:number)=>{if(R()<p)memos[k]=pick(l)};
  let days:string[]=[];
  for(let d=m+'-01';has(d,m);d=shift(d,1))days.push(d);
  if(days.some(d=>d<TODAY))days=days.filter(d=>d<TODAY);
  for(const d of days)for(const x of entries(d)){
    const u=x.u,k=rk(d,u.id),r=R(),half=halfOf(u.s,u.e);
    if(r<.022){recs[k]={off:true};memo(k,MEMOS.off,.5)}
    else if(r<.034&&u.bath){recs[k]={nobath:true};memo(k,MEMOS.bath,.6)}
    else if(r<.039&&!u.bath&&half!=='pm'){recs[k]={addbath:true};memo(k,MEMOS.addbath,.6)}
    else if(r<.047&&u.go&&u.back){recs[k]=R()<.6?{noback:true}:{nogo:true};memo(k,MEMOS.ride,.5)}
    else if(r<.050&&!u.go&&!u.back)recs[k]={addgo:true,addback:true};
    else if(r<.056&&!half){recs[k]={mode:'am',s:u.s,e:NOON,...(u.bath&&R()<.4?{nobath:true}:{}),...(u.back&&R()<.4?{noback:true}:{})};memo(k,MEMOS.half.slice(0,2),.6)}
    else if(r<.059&&half==='am'){recs[k]={mode:'time',s:u.s,e:DAY_E};memo(k,MEMOS.half.slice(2),.6)}
    else if(r<.066)memos[k]=pick(MEMOS.note);
  }
  // 予定のない日に来た人（日曜も混ぜる）
  const n=3+Math.floor(R()*3);
  for(let i=0;i<n&&days.length;i++){
    const d=i===0?days.find(d=>D(d).getDay()===0)??pick(days):pick(days),u=pick(USERS.filter(u=>!find(d,u.id)));
    if(u){applyAdd(d,u.id,usual(u,u.at&&(R()<.5?'am':'pm')));memo(rk(d,u.id),MEMOS.add,.5)}
  }
})}
// その日の一覧：いつもの人＋予定のない人
/** その日の曜日の時間を当てた利用者 */
const onDay=(u:User,d:string):User=>{const t=u.at?.[D(d).getDay()];return t?{...u,s:t[0],e:t[1]}:u};
/** 並ぶ人の u には、その日の予定の時間が入っている（曜日で違う人は、その曜日の時間。追加で来たときは、来た時間） */
export function entries(d:string):Entry[]{
  const out:Entry[]=[];
  for(const one of USERS){
    const a=adds[rk(d,one.id)],u=a&&one.at&&!one.dow.includes(D(d).getDay())?{...one,s:a.s,e:a.e}:onDay(one,d);
    if(u.dow.includes(D(d).getDay()))out.push({u,kind:'reg',base:{s:u.s,e:u.e,bath:u.bath,go:u.go,back:u.back},r:recs[rk(d,u.id)]||null});
    else if(a)out.push({u,kind:'add',base:a,r:null,a});
  }
  return out.sort((x,y)=>mins(x.base.s)-mins(y.base.s));
}
export const find=(d:string,id:number)=>entries(d).find(x=>x.u.id===id);
export const timeOf=(x:Entry):[string,string]=>x.r?.mode?[x.r.s!,x.r.e!]:[x.base.s,x.base.e];
export function setRec(d:string,uid:number,r:Rec|null){if(r)recs[rk(d,uid)]=r;else delete recs[rk(d,uid)]}
export function undoAdd(d:string,uid:number){delete adds[rk(d,uid)]}
export function applyAdd(d:string,uid:number,f:Add){adds[rk(d,uid)]={s:f.s,e:f.e,bath:f.bath,go:f.go,back:f.back}}

/* ---- 1人の1日の中身。実績の記録（スマホ）と実績の編集（パソコン）で同じ ---- */
/** 5つの項目。状態は「ある」と「なし」の2つだけ */
export const NAMES=['午前','午後','迎え','入浴','送り'] as const;
/** 見せる順。項目ごとにまとめる：午前・午後／送迎（迎え・送り）／入浴 */
export const GROUPS=[[0,1],[2,4],[3]];
export const HEADS=['時間','送迎','入浴'];
/** 時刻は入れず、午前と午後だけ。半日や、予定より長くいた日は、決まった時刻で記録する */
const NOON='12:00',ONE='13:00',DAY_S='9:00',DAY_E='16:00';
export const halfOf=(s:string,e:string):'am'|'pm'|null=>mins(e)<=mins(ONE)?'am':mins(s)>=mins(NOON)?'pm':null;
/** 午前にいるか・午後にいるか */
const halves=(s:string,e:string)=>{const h=halfOf(s,e);return[h!=='pm',h!=='am']};
export type Slot=[plan:boolean,has:boolean];
/** 5つの項目の [予定にあるか, 今日あるか]。予定のない日に来た人は、比べる予定がないので、どれも「予定どおり」と同じ扱いにする（色を付けない） */
export function slots(x:Entry):Slot[]{
  const r=x.r??{},b=x.base;
  if(x.a)return[...halves(b.s,b.e),b.go,b.bath,b.back].map((v):Slot=>[v,v]);
  const plan=halves(b.s,b.e),has=halves(...timeOf(x));
  const rest:Slot[]=[[b.go,b.go?!r.nogo:!!r.addgo],[b.bath,b.bath?!r.nobath:!!r.addbath],[b.back,b.back?!r.noback:!!r.addback]];
  return[[plan[0],has[0]],[plan[1],has[1]],...rest];
}
/** 予定と変わった人か（休み・追加・項目の増減）。メモは数えない */
export const changed=(x:Entry)=>!!x.r?.off||!!x.a||slots(x).some(([p,h])=>p!==h);
/** その日にあった項目の名前（見せる順） */
const present=(x:Entry)=>{const sl=slots(x);return GROUPS.flat().filter(i=>sl[i][1]).map(i=>NAMES[i])};
/** 変わったことを言葉で（読み上げと、マスの説明に使う）。予定どおりなら空 */
export function describe(x:Entry){
  if(x.r?.off)return'休み';
  if(x.a)return'追加：'+present(x).join('・');
  return slots(x).flatMap(([p,h],i)=>p===h?[]:[`${NAMES[i]}${h?'あり':'なし'}`]).join('、');
}
/* 休みにする前の記録と、取り消す前の追加。押し直したら元に戻す（ページを開いている間だけ覚える） */
const kept=new Map<string,Rec|null>(),keptAdd=new Map<string,Add>();
/** 追加で来た日に、最初に入れる中身。half＝午前か午後（曜日で時間が違う人は、人が選ぶ） */
export type Half='am'|'pm';
const usual=(u:User,half?:Half):Add=>({s:half==='pm'?ONE:half?DAY_S:u.s,e:half==='am'?NOON:half?DAY_E:u.e,bath:u.bath,go:u.go,back:u.back});
/** その人のその日の見え方。x がない＝来ない日（none=予定も記録もない、gone=追加を取り消した） */
export function view(d:string,uid:number){
  const u=USERS[uid],x=find(d,uid);
  if(x)return{x,off:!!x.r?.off,slots:slots(x),add:!!x.a,gone:false,none:false};
  const a=keptAdd.get(rk(d,uid)),b=a??usual(u),p=halves(b.s,b.e);
  return{x,off:true,slots:[[p[0],false],[p[1],false],[u.go,b.go],[u.bath,b.bath],[u.back,b.back]] as Slot[],add:false,gone:!!a,none:!a};
}
export type DayView=ReturnType<typeof view>;
/** 休みにする・戻す（予定のない人は、追加を取り消す）。午前と午後を両方なしにしたときも、同じ動き */
export function toggleOff(d:string,uid:number){
  const x=find(d,uid),k=rk(d,uid);
  if(!x)return;
  if(x.a){keptAdd.set(k,x.a);return commit(()=>undoAdd(d,uid))}
  commit(()=>{if(x.r?.off)setRec(d,uid,kept.get(k)??null);else{kept.set(k,x.r);setRec(d,uid,{off:true})}});
}
/** 予定のない日に、ふだんの予定の値で足す（取り消した追加があれば、それを戻す）。half を渡すと、午前か午後で足す */
export const addUsual=(d:string,uid:number,half?:Half)=>commit(()=>applyAdd(d,uid,half?usual(USERS[uid],half):keptAdd.get(rk(d,uid))??usual(USERS[uid])));
/** その人のその日の記録を消して、予定どおりに戻す（休み・項目の増減・追加・メモ。予定のない日は、追加が取り消される） */
export const clearDay=(d:string,uid:number)=>commit(()=>{const k=rk(d,uid);delete recs[k];delete adds[k];delete memos[k];kept.delete(k);keptAdd.delete(k)});
/** 項目（NAMES の番号）を押す。ある・なしが、その場で切り替わる。
    午前・午後は別々に切り替わり、両方なくなったら休み（予定のない人は、追加の取り消し）。休みの日に押したら、その半日だけ来ることにして、迎え・入浴・送りは休みにする前の記録に戻す。
    迎え・入浴・送りは、予定にあるものは「今日はない」、予定にないものは「今日はある」を切り替える（休みの日は変えない） */
export function flipSlot(d:string,uid:number,i:number){
  const x=find(d,uid),u=x?.u??USERS[uid],k=rk(d,uid),plan=halves(u.s,u.e);
  // 午前・午後にいる日の時刻。予定にない側は、決まった時刻（9:00〜・〜16:00）で足す
  const timesFor=(n:boolean[]):[string,string]=>n[0]===plan[0]&&n[1]===plan[1]?[u.s,u.e]:[n[0]?(plan[0]?u.s:DAY_S):ONE,n[1]?(plan[1]?u.e:DAY_E):NOON];
  const only=[i===0,i===1],key=(['go','bath','back'] as const)[i-2];
  if(!x||x.a){
    const a=x?.a,putAdd=(v:Partial<Add>)=>commit(()=>applyAdd(d,uid,{...(a??keptAdd.get(k)??usual(u)),...v}));
    if(!a){if(i<2){const[s,e]=timesFor(only);putAdd({s,e})}return}
    if(i>1)return putAdd({[key]:!a[key]});
    const n=halves(a.s,a.e);n[i]=!n[i];
    if(!n[0]&&!n[1])return toggleOff(d,uid);
    const[s,e]=timesFor(n);return putAdd({s,e});
  }
  const b=x.base,r=x.r??{};
  const put=(v:Rec,r0:Rec)=>{
    const n={mode:r0.mode??null,s:r0.s??b.s,e:r0.e??b.e,nobath:!!r0.nobath,nogo:!!r0.nogo,noback:!!r0.noback,addbath:!!r0.addbath,addgo:!!r0.addgo,addback:!!r0.addback,...v};
    commit(()=>setRec(d,uid,n.mode||n.nobath||n.nogo||n.noback||n.addbath||n.addgo||n.addback?n:null));
  };
  const setTime=([s,e]:[string,string],r0:Rec)=>put({s,e,mode:s===u.s&&e===u.e?null:halfOf(s,e)??'time'},r0);
  if(i>1){if(!r.off)put(b[key]?{[`no${key}`]:!r[`no${key}`]}:{[`add${key}`]:!r[`add${key}`]},r);return}
  if(r.off){toggleOff(d,uid);return setTime(timesFor(only),find(d,uid)?.r??{})}
  const n=halves(...timeOf(x));n[i]=!n[i];
  if(!n[0]&&!n[1])return toggleOff(d,uid);
  setTime(timesFor(n),r);
}

/* ---- 変更点（1か月分） ---- */
export const TYPE={78:'要介護',A6:'要支援',A7:'サービスA'};
export const step=(m:string,n:number)=>{const[a,b]=m.split('-').map(Number);return key(new Date(a,b-1+n,1)).slice(0,7)};
export const mn=(m:string)=>`${+m.slice(5)}月`;
export const has=(d:string,m:string)=>d.slice(0,7)===m;
/** 1か月分の、変更点（予定と違った日）。1人の1日で1つ。label は 休み・追加・変更。変更の日は、違った項目を todo に、追加の日は、その日にあった項目を has に持つ */
export function items(m:string):Item[]{
  const out:Item[]=[];
  const push=(k:string,label:string,todo:Todo[],has:string[]=[])=>{
    const[d,u]=k.split('|'),id=`${k}@${m}`,lines=todo.length?todo.map(t=>`${t.what} ${t.has?'あり':'なし'}`):[label,...has],sig=lines.join('/');
    out.push({key:k,uid:+u,id,sig,d,label,short:todo.length?lines.join('、'):has.join('・'),lines,cells:[k],todo,has});
  };
  for(const k of Object.keys(recs)){
    const[d,id]=k.split('|'),x=find(d,+id);
    if(!x||x.kind!=='reg'||!has(d,m))continue;
    if(x.r?.off){push(k,'休み',[]);continue}
    const sl=slots(x),todo=[0,1,2,4,3].filter(i=>sl[i][0]!==sl[i][1]).map((i):Todo=>({what:NAMES[i],has:sl[i][1]}));
    if(todo.length)push(k,'変更',todo);
  }
  for(const k of Object.keys(adds)){const[d,id]=k.split('|'),x=find(d,+id);if(x?.a&&has(d,m))push(k,'追加',[],present(x))}
  return out.sort((a,b)=>a.uid-b.uid||(a.d<b.d?-1:a.d>b.d?1:0));
}
// 予定の回数 − 休み ＋ 追加 ＝ 実績
export function counts(uid:number,m:string){
  const c={plan:0,off:0,add:0,real:0};
  for(let d=m+'-01';has(d,m);d=shift(d,1)){
    const x=find(d,uid);if(!x)continue;
    const off=x.r&&x.r.off;
    if(x.kind==='reg'){c.plan++;if(off)c.off++}else if(!off)c.add++;
  }
  c.real=c.plan-c.off+c.add;return c;
}

if(!load()){reset();save()}
/* ほかの端末から届いた記録に置き換えて、描き直す（この画面の操作ではないので、操作のログには入れない） */
notify=startSync(STORE,()=>JSON.parse(pack()),s=>{({recs={},adds={},memos={},checked={},bills={},when={},start=TODAY}=s as {recs?:typeof recs;adds?:typeof adds;memos?:typeof memos;checked?:typeof checked;bills?:typeof bills;when?:typeof when;start?:string});keep();bump()});

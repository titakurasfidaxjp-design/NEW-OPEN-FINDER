// v6.2: validate a short, user-pasted excerpt; no third-party fetch or storage.
// Location inference is not confirmation that a business exists.
import {assessOpeningGeo,GEO_TARGET} from '../lib/geo-verify.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
export default async function handler(request){
 if(request.method!=='POST')return respond({error:'POSTのみ対応しています'},405);
 let payload;
 try{const raw=await request.text();if(raw.length>6000)return respond({error:'本文抜粋は2000文字以内にしてください'},413);payload=JSON.parse(raw)}
 catch{return respond({error:'入力内容を読み取れませんでした'},400)}
 const title=String(payload?.title||'').slice(0,300);
 const excerpt=String(payload?.excerpt||'').trim();
 const region=String(payload?.region||'');
 if(!title||excerpt.length<8||excerpt.length>2000||!GEO_TARGET.includes(region))return respond({error:'見出し・地域・8〜2000文字の抜粋を指定してください'},400);
 const geo=assessOpeningGeo({title,region,articleBody:excerpt});
 return respond({status:geo.status,region:geo.region,evidence:geo.evidence,source:geo.source,confidence:geo.confidence,explanation:geo.status==='matched'?'記事の抜粋から対象県の地名を推定しました。現地住所や店舗実在の確認ではありません。':geo.status==='outside'?'記事の抜粋から対象外地域が推定されました。誤判定防止のため自動削除はしません。':'本文から開業地を一意に特定できませんでした。'});
}

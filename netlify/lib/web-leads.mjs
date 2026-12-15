import {parseRSS,articleId} from '../functions/search-openings.mjs';
import {TARGET_REGIONS,REGION_CITIES} from './discovery-queries.mjs';
import {assessOpeningGeo} from './geo-verify.mjs';
export const WEB_STORE='olf-web-v71';
const patterns=[
 ['new','("ホームページを公開しました" OR "ホームページを公開いたしました" OR "ホームページ公開のお知らせ" OR "公式サイトを公開しました")'],
 ['new','("ホームページを開設しました" OR "ホームページを開設いたしました" OR "ホームページ開設のお知らせ" OR "Webサイトを開設しました" OR "ホームページを新設しました")'],
 ['renew','("ホームページをリニューアルしました" OR "ホームページをリニューアルいたしました" OR "ホームページリニューアルのお知らせ" OR "サイトリニューアルのお知らせ" OR "Webサイトをリニューアルしました" OR "ホームページを一新しました")'],
 ['special','("採用サイト" OR "サービスサイト" OR "公式サイト" OR "Webサイト" OR "ランディングページ") ("公開しました" OR "公開いたしました" OR "開設しました" OR "リニューアルしました" OR "公開のお知らせ")']
];
export function queries(region,now=new Date()) {const places=[region+'県',...REGION_CITIES[region]].map(x=>'"'+x+'"').join(' OR ');const after=new Date(now.getTime()-30*86400000).toISOString().slice(0,10);return patterns.map(([kind,p])=>({kind,q:`${p} (${places}) after:${after} -制作実績 -制作事例 -制作させていただきました -site:go.jp -site:lg.jp -site:ac.jp -site:ed.jp -site:prtimes.jp -site:atpress.ne.jp -site:news.yahoo.co.jp`}));}
const plain=x=>String(x||'').replace(/<[^>]*>/g,' ').normalize('NFKC');
export function classifyWeb(item,kind,region,route,now=new Date()){
 const title=plain(item.title),summary=plain(item.summary),t=title+' '+summary;
 if(route!=='google')return null;
 const link=String(item.url||'');let u;try{u=new URL(link);}catch{return null;}
 if(u.protocol!=='https:'&&u.protocol!=='http:')return null;
 if(/(?:^|\.)(?:go\.jp|lg\.jp|ac\.jp|ed\.jp|prtimes\.jp|atpress\.ne\.jp|news\.yahoo\.co\.jp|facebook\.com|instagram\.com|x\.com|note\.com|google\.com)$/.test(u.hostname))return null;
 if(/制作実績|制作事例|制作させていただ|制作を担当|制作を手掛け|制作会社おすすめ|制作費用|作り方|納品しました|クライアント様|公開予定|開設予定|リニューアル予定|公開支援|制作会社募集/.test(t)||/(?:^|\/)(?:works|portfolio|case-study|casestudy|achievements)(?:\/|$)/i.test(u.pathname))return null;
 const subject='(?:ホームページ|ウェブサイト|web\\s*サイト|公式サイト|採用サイト|サービスサイト|ランディングページ|特設サイト|HP)';
 const event='(?:公開|開設|新設|リニューアル|一新|オープン)';
 const notice=new RegExp(subject+'(?:を|の|が|、|\\s|新規|全面|新しく|正式に|この度|について){0,12}'+event+'(?:\\s|を|の|が|いたしました|致しました|しました|されました|しております|いたします|のお知らせ|お知らせ|完了|$|[！!。｜|])','i');
 if(!notice.test(title)&&!notice.test(summary))return null;
 const geo=assessOpeningGeo({title,summary});if(geo.status==='outside'||(geo.status==='matched'&&geo.region!==region))return null;
 const date=String(item.publishedAt||'');const stamp=Date.parse(date);if(Number.isFinite(stamp)&&(stamp<now.getTime()-30*86400000||stamp>now.getTime()+86400000))return null;
 const evidence=notice.test(title)?title:summary;
 const type=/採用サイト|サービスサイト|ランディングページ|特設サイト/.test(evidence)?'special':/リニューアル|一新/.test(evidence)?'renew':'new';
 let canonical=link;try{const u=new URL(link);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/.test(k))u.searchParams.delete(k);canonical=u.href;}catch{}
 return {id:route==='news'?articleId(title,item.source):canonical,title,summary,url:canonical,source:item.source||'',region:geo.status==='matched'?geo.region:'未確認',queryRegion:region,kind:type,route,publishedAt:date,quality:'review',noticeEvidence:evidence,geoEvidence:geo.evidence||'',firstSeenAt:now.toISOString(),lastSeenAt:now.toISOString()};
}
async function search(q,route,key,fetcher){let url,opts={signal:AbortSignal.timeout(7500)};if(route==='google'){url='https://google.serper.dev/search';opts={...opts,method:'POST',headers:{'X-API-KEY':key,'Content-Type':'application/json'},body:JSON.stringify({q,gl:'jp',hl:'ja',num:10,tbs:'qdr:m'})};}else{url='https://news.google.com/rss/search?'+new URLSearchParams({q,hl:'ja',gl:'JP',ceid:'JP:ja'});}
 const r=await fetcher(url,opts);if(!r.ok)throw Error('HTTP '+r.status);if(route==='google'){const j=await r.json();if(!Array.isArray(j.organic))return [];return j.organic.map(a=>({title:a.title,url:a.link,summary:a.snippet,publishedAt:a.date,source:'Google検索'}));}const xml=await r.text();if(!/<rss[\s>]/i.test(xml))throw Error('RSS形式エラー');return parseRSS(xml);}
export async function scanWeb(region,{getStore,fetcher=fetch,now=new Date(),apiKey=process.env.SERPER_API_KEY}={}){
 if(!TARGET_REGIONS.includes(region))throw Error('region');const store=getStore(WEB_STORE);const old=await store.get(region,{type:'json',consistency:'strong'});const map=new Map((old?.articles||[]).filter(a=>Date.parse(a.lastSeenAt)>now.getTime()-45*86400000).map(a=>[a.id,a]));const jobs=queries(region,now).flatMap(x=>(apiKey?['google']:[]).map(route=>({...x,route})));const errors=apiKey?[]:['SERPER_API_KEY 未設定：通常Google検索を実行できません'];let completed=0;
 await Promise.all(jobs.map(async j=>{try{const items=await search(j.q,j.route,apiKey,fetcher);for(const item of items){const a=classifyWeb(item,j.kind,region,j.route,now);if(!a)continue;const prev=map.get(a.id);map.set(a.id,{...a,firstSeenAt:prev?.firstSeenAt||a.firstSeenAt});}completed++;}catch(e){errors.push(j.route+'/'+j.kind+': '+e.message);}}));
 const result={updatedAt:now.toISOString(),completed,expected:jobs.length,googleEnabled:!!apiKey,errors,articles:[...map.values()].sort((a,b)=>b.firstSeenAt.localeCompare(a.firstSeenAt)).slice(0,500)};await store.setJSON(region,result);return {region,completed,errors,count:result.articles.length,googleEnabled:!!apiKey};
}

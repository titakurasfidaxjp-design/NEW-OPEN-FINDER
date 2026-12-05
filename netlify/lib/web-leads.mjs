import {parseRSS,articleId} from '../functions/search-openings.mjs';
import {TARGET_REGIONS,REGION_CITIES} from './discovery-queries.mjs';
import {assessOpeningGeo} from './geo-verify.mjs';
export const WEB_STORE='olf-web-v7';
const patterns=[['new','("ホームページを公開" OR "ホームページを開設" OR "ホームページ開設のお知らせ" OR "公式サイトを公開" OR "Webサイトを新設")'],['renew','("ホームページをリニューアル" OR "サイトリニューアルのお知らせ" OR "Webサイトをリニューアル" OR "ホームページを一新")'],['special','("採用サイト" OR "サービスサイト" OR "ランディングページ" OR "特設サイト") ("公開" OR "開設" OR "リニューアル")'],['portfolio','("制作実績" OR "制作事例" OR "制作させていただきました") ("ホームページ" OR "Webサイト")']];
export function queries(region,now=new Date()) {const places=[region+'県',...REGION_CITIES[region]].map(x=>'"'+x+'"').join(' OR ');const after=new Date(now.getTime()-30*86400000).toISOString().slice(0,10);return patterns.map(([kind,p])=>({kind,q:`${p} (${places}) after:${after} -site:go.jp -site:lg.jp -site:ac.jp -site:ed.jp`}));}
const plain=x=>String(x||'').replace(/<[^>]*>/g,' ').normalize('NFKC');
export function classifyWeb(item,kind,region,route,now=new Date()){
 const title=plain(item.title),summary=plain(item.summary),t=title+' '+summary;
 if(!/ホームページ|web\s*サイト|公式サイト|採用サイト|サービスサイト|ランディングページ|特設サイト|制作実績|制作事例/i.test(t))return null;
 if(!/公開|開設|新設|開設|リニューアル|一新|制作|オープン/.test(t))return null;
 if(/制作会社\s*募集|作り方|制作費用の相場|制作会社おすすめ|リニューアルの方法|公開予定のお知らせ/.test(title))return null;
 const geo=assessOpeningGeo({title,summary});if(geo.status==='outside'||(geo.status==='matched'&&geo.region!==region))return null;
 const date=String(item.publishedAt||'');const stamp=Date.parse(date);if(route==='news'&&Number.isFinite(stamp)&&stamp<now.getTime()-30*86400000)return null;
 const type=/制作実績|制作事例|制作させていただきました/.test(title)?'portfolio':/採用サイト|サービスサイト|ランディングページ|特設サイト/.test(title)?'special':/リニューアル|一新/.test(title)?'renew':/公開|開設|新設|オープン/.test(title)?'new':kind;
 const link=String(item.url||'');if(!/^https:\/\//.test(link))return null;
 let canonical=link;try{const u=new URL(link);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/.test(k))u.searchParams.delete(k);canonical=u.href;}catch{}
 return {id:route==='news'?articleId(title,item.source):canonical,title,summary,url:canonical,source:item.source||'',region:geo.status==='matched'?geo.region:'未確認',queryRegion:region,kind:type,route,publishedAt:date,quality:'review',geoEvidence:geo.evidence||'',firstSeenAt:now.toISOString(),lastSeenAt:now.toISOString()};
}
async function search(q,route,key,fetcher){let url,opts={signal:AbortSignal.timeout(7500)};if(route==='google'){url='https://google.serper.dev/search';opts={...opts,method:'POST',headers:{'X-API-KEY':key,'Content-Type':'application/json'},body:JSON.stringify({q,gl:'jp',hl:'ja',num:10,tbs:'qdr:m'})};}else{url='https://news.google.com/rss/search?'+new URLSearchParams({q,hl:'ja',gl:'JP',ceid:'JP:ja'});}
 const r=await fetcher(url,opts);if(!r.ok)throw Error('HTTP '+r.status);if(route==='google'){const j=await r.json();if(!Array.isArray(j.organic))return [];return j.organic.map(a=>({title:a.title,url:a.link,summary:a.snippet,publishedAt:a.date,source:'Google検索'}));}const xml=await r.text();if(!/<rss[\s>]/i.test(xml))throw Error('RSS形式エラー');return parseRSS(xml);}
export async function scanWeb(region,{getStore,fetcher=fetch,now=new Date(),apiKey=process.env.SERPER_API_KEY}={}){
 if(!TARGET_REGIONS.includes(region))throw Error('region');const store=getStore(WEB_STORE);const old=await store.get(region,{type:'json',consistency:'strong'});const map=new Map((old?.articles||[]).filter(a=>Date.parse(a.lastSeenAt)>now.getTime()-45*86400000).map(a=>[a.id,a]));const jobs=queries(region,now).flatMap(x=>['news',...(apiKey?['google']:[])].map(route=>({...x,route})));const errors=[];let completed=0;
 await Promise.all(jobs.map(async j=>{try{const items=await search(j.q,j.route,apiKey,fetcher);for(const item of items){const a=classifyWeb(item,j.kind,region,j.route,now);if(!a)continue;const prev=map.get(a.id);map.set(a.id,{...a,firstSeenAt:prev?.firstSeenAt||a.firstSeenAt});}completed++;}catch(e){errors.push(j.route+'/'+j.kind+': '+e.message);}}));
 const result={updatedAt:now.toISOString(),completed,expected:jobs.length,googleEnabled:!!apiKey,errors,articles:[...map.values()].sort((a,b)=>b.firstSeenAt.localeCompare(a.firstSeenAt)).slice(0,500)};await store.setJSON(region,result);return {region,completed,errors,count:result.articles.length,googleEnabled:!!apiKey};
}

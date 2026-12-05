import {scanShard} from '../lib/daily-core.mjs';
import {getStore} from '@netlify/blobs';
export default async function(){console.log(await scanShard('石川',0,{getStore}));}
export const config={schedule:'12 21 * * *'};

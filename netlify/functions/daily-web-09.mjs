import {scanWeb} from '../lib/web-leads.mjs';
import {getStore} from '@netlify/blobs';
export default async function(){console.log(await scanWeb('長野',{getStore}));}
export const config={schedule:'38 21 * * *'};

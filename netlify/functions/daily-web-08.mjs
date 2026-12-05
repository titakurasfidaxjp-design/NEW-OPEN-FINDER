import {scanWeb} from '../lib/web-leads.mjs';
import {getStore} from '@netlify/blobs';
export default async function(){console.log(await scanWeb('富山',{getStore}));}
export const config={schedule:'36 21 * * *'};

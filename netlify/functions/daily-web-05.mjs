import {scanWeb} from '../lib/web-leads.mjs';
import {getStore} from '@netlify/blobs';
export default async function(){console.log(await scanWeb('滋賀',{getStore}));}
export const config={schedule:'30 21 * * *'};

import {scanWeb} from '../lib/web-leads.mjs';
import {getStore} from '@netlify/blobs';
export default async function(){console.log(await scanWeb('三重',{getStore}));}
export const config={schedule:'28 21 * * *'};

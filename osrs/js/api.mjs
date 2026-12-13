import {validMapping,validLatest} from './market.mjs';
const BASE='https://prices.runescape.wiki/api/v2/osrs';
const PREFIX='kebabserver-ge-v1:';
export function readCache(key, validate) {
  try { const x=JSON.parse(localStorage.getItem(PREFIX+key)); return x && Number.isFinite(x.at) && validate(x.data) ? x : null; } catch { return null; }
}
function writeCache(key,x){try{localStorage.setItem(PREFIX+key,JSON.stringify(x));}catch{/* storage unavailable */}}
async function fetchJSON(path, validate) {
  const response=await fetch(BASE+'/'+path,{cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
  if(!response.ok) throw new Error('Market API HTTP '+response.status);
  const data=await response.json(); if(!validate(data)) throw new Error('Unexpected '+path+' response');
  return data;
}
export async function loadMapping(){
  const cached=readCache('mapping',validMapping);
  if(cached && Date.now()-cached.at<86400000) return cached;
  try {const x={data:await fetchJSON('mapping',validMapping),at:Date.now()};writeCache('mapping',x);return x;}
  catch(e){if(cached)return cached;throw e;}
}
export async function loadLatest(){
  const x={data:await fetchJSON('latest',validLatest),at:Date.now()};writeCache('latest',x);return x;
}
export function cachedLatest(){return readCache('latest',validLatest);}
function validHourly(x){return validLatest(x)&&Number.isFinite(x.timestamp);}
export function cachedHourly(){return readCache('hourly',validHourly);}
let lastHourlyAttempt=0;
export async function loadHourly(){const cached=cachedHourly();if(cached&&Date.now()-cached.at<300000)return cached;if(Date.now()-lastHourlyAttempt<300000)return cached;lastHourlyAttempt=Date.now();try{const x={data:await fetchJSON('1h',validHourly),at:Date.now()};writeCache('hourly',x);return x;}catch{return cached;}}

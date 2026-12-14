export const $ = id => document.getElementById(id);
export const on = (id,fn) => $(id).addEventListener('click',fn);
export const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
export const stamp = n => '00:'+String(Math.floor(n)).padStart(2,'0');
export function say(id,t) {
  const e = $(id);
  if (e.textContent !== String(t)) e.textContent = t;
}
export const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

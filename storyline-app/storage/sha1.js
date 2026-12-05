// 글의 지문(SHA-1, 16진수 40자): 앱(Node)과 브라우저가 똑같이 계산해야 해서 순수 JS 로
//   클라우드 동기화가 '이 글이 마지막으로 맞춘 글과 같은지'를 볼 때 씀 (보안용 아님)
//   index.html 웹 버전은 <script> 로, storage/ 는 require 로 씀
//   앱(main.js)은 더 빠른 Node crypto 를 씀 (sha1Node) — 값은 똑같음
//   빠르게: 글자 → UTF-8 바이트는 TextEncoder, 계산은 32비트 정수 배열로 (예전 방식보다 10배쯤 빠름 · 큰 작품도 폰에서 끊기지 않게)
const utf8=typeof TextEncoder==='function'?(()=>{const enc=new TextEncoder();return s=>enc.encode(s)})():s=>{const b=unescape(encodeURIComponent(s)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const W=new Int32Array(80);
function sha1(text){
  const bytes=utf8(String(text)),n=bytes.length;
  const nw=((n+8)>>6)+1<<4,words=new Int32Array(nw);
  let i=0;
  for(const end=n&~3;i<end;i+=4)words[i>>2]=bytes[i]<<24|bytes[i+1]<<16|bytes[i+2]<<8|bytes[i+3];
  for(;i<n;i++)words[i>>2]|=bytes[i]<<(24-(i&3)*8);
  words[n>>2]|=0x80<<(24-(n&3)*8);
  words[nw-1]=n*8;words[nw-2]=Math.floor(n/0x20000000);      // 길이(비트) 위쪽 32비트
  let h0=0x67452301,h1=0xefcdab89|0,h2=0x98badcfe|0,h3=0x10325476,h4=0xc3d2e1f0|0;
  for(let b=0;b<nw;b+=16){
    for(let j=0;j<16;j++)W[j]=words[b+j];
    for(let j=16;j<80;j++){const x=W[j-3]^W[j-8]^W[j-14]^W[j-16];W[j]=x<<1|x>>>31}
    let a=h0,bb=h1,c=h2,d=h3,e=h4,t;
    for(let j=0;j<20;j++){t=(a<<5|a>>>27)+((bb&c)|(~bb&d))+e+0x5a827999+W[j]|0;e=d;d=c;c=bb<<30|bb>>>2;bb=a;a=t}
    for(let j=20;j<40;j++){t=(a<<5|a>>>27)+(bb^c^d)+e+0x6ed9eba1+W[j]|0;e=d;d=c;c=bb<<30|bb>>>2;bb=a;a=t}
    for(let j=40;j<60;j++){t=(a<<5|a>>>27)+((bb&c)|(bb&d)|(c&d))+e+0x8f1bbcdc+W[j]|0;e=d;d=c;c=bb<<30|bb>>>2;bb=a;a=t}
    for(let j=60;j<80;j++){t=(a<<5|a>>>27)+(bb^c^d)+e+0xca62c1d6+W[j]|0;e=d;d=c;c=bb<<30|bb>>>2;bb=a;a=t}
    h0=h0+a|0;h1=h1+bb|0;h2=h2+c|0;h3=h3+d|0;h4=h4+e|0;
  }
  return [h0,h1,h2,h3,h4].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
/* global module, TextEncoder */
if(typeof module!=='undefined')module.exports={sha1};

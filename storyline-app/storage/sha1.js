// 글의 지문(SHA-1, 16진수 40자): 앱(Node)과 브라우저가 똑같이 계산해야 해서 순수 JS 로
//   클라우드 동기화가 '이 글이 마지막으로 맞춘 글과 같은지'를 볼 때 씀 (보안용 아님)
//   index.html 웹 버전은 <script> 로, storage/ 는 require 로 씀
function sha1(text){
  const s=unescape(encodeURIComponent(String(text)));      // UTF-8 바이트
  const n=s.length,words=new Array(((n+8)>>6)+1<<4).fill(0);
  for(let i=0;i<n;i++)words[i>>2]|=s.charCodeAt(i)<<(24-(i&3)*8);
  words[n>>2]|=0x80<<(24-(n&3)*8);
  words[words.length-1]=n*8;
  const w=new Array(80);
  let h0=0x67452301,h1=0xefcdab89,h2=0x98badcfe,h3=0x10325476,h4=0xc3d2e1f0;
  const rol=(x,c)=>(x<<c)|(x>>>(32-c));
  for(let b=0;b<words.length;b+=16){
    for(let i=0;i<16;i++)w[i]=words[b+i];
    for(let i=16;i<80;i++)w[i]=rol(w[i-3]^w[i-8]^w[i-14]^w[i-16],1);
    let a=h0,bb=h1,c=h2,d=h3,e=h4;
    for(let i=0;i<80;i++){
      const f=i<20?(bb&c)|(~bb&d):i<40?bb^c^d:i<60?(bb&c)|(bb&d)|(c&d):bb^c^d;
      const k=i<20?0x5a827999:i<40?0x6ed9eba1:i<60?0x8f1bbcdc:0xca62c1d6;
      const t=(rol(a,5)+f+e+k+w[i])|0;
      e=d;d=c;c=rol(bb,30);bb=a;a=t;
    }
    h0=(h0+a)|0;h1=(h1+bb)|0;h2=(h2+c)|0;h3=(h3+d)|0;h4=(h4+e)|0;
  }
  return [h0,h1,h2,h3,h4].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
/* global module */
if(typeof module!=='undefined')module.exports={sha1};

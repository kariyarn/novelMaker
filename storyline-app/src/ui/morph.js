/* ============ 화면 전환: 두 화면에 모두 있는 것만 제자리로 옮겨 가고, 나머지는 조용히 바뀜 ============
   브라우저의 View Transitions 를 씀. 못 쓰는 곳 · 움직임 줄이기에서는 그냥 바뀜 (모양은 styles/states.css)
   옮겨 가는 것: 작품 이름 · 화면 탭 · 오른쪽 단추 · 같은 카드. from · to 를 주면 카드 대신 그 둘을 이음 (누른 카드 → 원고) */
const MORPH={brand:['.wrtop .brand','#top .brand'],nav:['.dtabs','#top .itabs'],tools:['.wrtop>div:last-child','#top .topr'],stage:['#zen .zviz']};
const inSight=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth};
function morph(fn,from,to){
  const root=document.documentElement;if(!document.startViewTransition||calmMotion()||document.hidden)return fn();
  let w0=0;const on=new Map(),wipe=()=>{on.forEach(e=>{e.style.viewTransitionName=e.style.viewTransitionClass=''});on.clear()};
  const put=(e,n)=>{if(e&&!on.has(n)&&inSight(e)){e.style.viewTransitionName='m-'+n;if(n==='card'){const r=e.getBoundingClientRect(),w=r.width*r.height;e.style.viewTransitionClass=w<w0?'shut':'open';w0=w}else if(n[0]==='c')e.style.viewTransitionClass='card';on.set(n,e)}};      // 같은 이름이 둘이면 전환이 통째로 취소되므로 하나만
  const mark=one=>{
    wipe();if(one)put(one(),'card');const zen=document.getElementById('zen');
    for(const n in MORPH)if(!zen||n==='stage')put(MORPH[n].map(s=>document.querySelector(s)).find(e=>e&&inSight(e)),n);
    if(!one)document.querySelectorAll('#mid .kcard.board[data-id],#pool .kcard.pool[data-id],.wrcards .wrcard[data-id]').forEach(e=>{if(on.size<16)put(e,'c-'+e.dataset.id)});
  };
  mark(from);root.classList.add('morphing');
  const t=morph.now=document.startViewTransition(()=>{fn();mark(to);
    document.getAnimations().forEach(a=>{if(a.animationName&&a.effect.getComputedTiming().endTime<1e4)a.finish()})});      // 새 화면이 스스로 나타나는 움직임은 끝난 것으로: 전환 뒤에 처음부터 다시 나타나며 앞 화면이 비치지 않게
  t.ready.catch(()=>{});      // 전환 중에 또 누르면 앞 전환은 건너뜀 (화면은 바뀜)
  t.finished.catch(()=>{}).then(()=>{if(morph.now!==t)return;wipe();root.classList.remove('morphing')});
}

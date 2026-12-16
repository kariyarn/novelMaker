/* 앱 안의 대화상자: 시스템 alert / confirm / prompt 대신 (앱 디자인과 맞추고 Esc · Enter 지원) */
/* need: 비워 두고 확인하면 이 문구를 보여 주고 닫지 않음 · check(값): 문구를 돌려주면 그 문구를 보여 주고 닫지 않음 (예: 이미 있는 이름) */
function appDialog({msg,input,def,ok='확인',cancel='취소',danger=false,need,check,max}){return new Promise(res=>{
  const o=document.createElement('div');o.className='dlg';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
  const b=document.createElement('div');b.className='dlgbox';
  const t=document.createElement('div');t.className='dlgmsg';t.textContent=keyText(msg);b.append(t);
  let i=null,er=null;if(input){i=document.createElement('input');i.className='dlgin';if(max)i.maxLength=max;if(def)i.value=def;b.append(i)}
  if(need){er=document.createElement('div');er.className='dlgerr';er.setAttribute('role','alert');b.append(er);i.addEventListener('input',()=>{er.textContent='';i.removeAttribute('aria-invalid')})}
  const r=document.createElement('div');r.className='dlgrow';
  const prev=document.activeElement;
  const done=v=>{o.remove();document.removeEventListener('keydown',key,true);if(prev&&prev.focus&&document.contains(prev))try{prev.focus()}catch(e){}res(v)};
  const c=document.createElement('button');c.textContent=cancel;c.onclick=()=>done(input?null:false);
  const k=document.createElement('button');k.textContent=ok;k.className=danger?'on danger':'on';k.onclick=()=>{const bad=need&&(!i.value.trim()?need:(check&&check(i.value.trim())));if(bad){er.textContent=bad;i.setAttribute('aria-invalid','true');i.focus();return}done(input?i.value:true)};
  if(cancel)r.append(c);r.append(k);b.append(r);o.append(b);
  o.addEventListener('mousedown',e=>{if(e.target===o)done(input?null:(cancel?false:true))});
  const key=e=>{if(e.isComposing)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(input?null:(cancel?false:true))}
    else if(e.key==='Enter'&&(!input||document.activeElement===i)){e.preventDefault();e.stopPropagation();k.click()}
    else if(e.key==='Tab'){const f=[...b.querySelectorAll('button,input')],x=f.indexOf(document.activeElement);e.preventDefault();f[(x+(e.shiftKey?f.length-1:1))%f.length].focus()}};      // 포커스가 대화상자 밖으로 나가지 않게
  document.addEventListener('keydown',key,true);
  document.body.append(o);if(i){i.focus();if(def)i.select()}else k.focus();
})}
const askText=(msg,def)=>appDialog({msg,input:true,def});
const NAME_MAX=40;      // 인물 · 설정 · 분류 이름 최대 글자 수 (긴 이름이 목록 · 시트 제목에서 꺾이거나 잘리지 않게)
const askName=(msg,def,check)=>appDialog({msg,input:true,def,need:'이름을 입력해 주세요',check,max:NAME_MAX});      // 이름 묻기: 비워 두고 확인하면 창을 닫지 않고 알려 줌 (취소 · Esc 는 그대로)
const askConfirm=(msg,o={})=>appDialog({msg,ok:o.ok||'확인',danger:!!o.danger});
const notice=msg=>appDialog({msg,cancel:'',ok:'확인'});
const dupNameMsg=exceptId=>v=>{const d=dupName(v,exceptId);return d?`'${d.name}'${jo(d.name,'은는')} 이미 있는 이름이에요`:''};      // 인물 · 설정 이름 묻기: 이미 있는 이름이면 창 안에서 알려 줌

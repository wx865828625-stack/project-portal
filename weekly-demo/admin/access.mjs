// The only public report-specific value is a digest. A visitor cannot obtain
// report bytes by changing a CSS rule, guessing a URL, or editing the session.
const approved='9d9369365b61de53ea8984624efd35dd1a98ee0275e46bda15cf06e336509446';
const $=id=>document.getElementById(id);
const source=$('welcome'), actions=$('controls'), viewer=$('viewer'), status=$('state');
let report=null, frame=null, current=0, expires=0;
function reset(){
  ++current;
  frame=null;
  report=null;
  expires=0;
  viewer.replaceChildren();
  viewer.hidden=true;
  actions.hidden=true;
  source.hidden=false;
  status.textContent='';
  $('file').value='';
}
async function verify(bytes){
  const id=++current;
  status.textContent='正在本机核对文件…';
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(id!==current)return;
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==approved){
    status.textContent='文件不匹配。请使用管理员专区的最新版文件。';
    $('file').value='';
    return;
  }
  status.textContent='';
  if(id!==current)return;
  report=bytes;
  expires=Date.now()+600000;
  source.hidden=true;
  actions.hidden=false;
  $('view').focus();
}
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  if(file.size>16*1024*1024){status.textContent='请选择管理员专区的周报文件。';return}
  try{await verify(await file.arrayBuffer())}
  catch{status.textContent='文件校验失败，请使用新版浏览器通过 HTTPS 访问。'}
};
$('forget').onclick=reset;
$('view').onclick=()=>{
  if(!report||Date.now()>expires)return reset();
  frame=document.createElement('iframe');
  frame.title='周报助手 · 实际成品';
  frame.setAttribute('sandbox','allow-scripts');
  frame.referrerPolicy='no-referrer';
  frame.srcdoc=new TextDecoder().decode(report);
  viewer.replaceChildren(frame);
  viewer.hidden=false;
  expires=Date.now()+600000;
};
window.addEventListener('message',e=>{
  if(!frame||e.source!==frame.contentWindow)return;
  if(e.data==='lock')reset();
  if(e.data==='active'&&Date.now()<expires)expires=Date.now()+600000;
});
function check(){if(expires&&Date.now()>=expires)reset()}
setInterval(check,5000);
document.addEventListener('visibilitychange',check);
window.addEventListener('pagehide',reset);
window.addEventListener('pageshow',e=>{if(e.persisted)reset()});
reset();

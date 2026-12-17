'use strict';
const $=id=>document.getElementById(id);
const movie=$('movie'),music=$('music'),start=$('start'),words=$('words'),err=document.querySelector('.error');
const pad=n=>String(n).padStart(2,'0');
const clock=value=>Math.floor(value/60)+':'+pad(Math.floor(value%60));
const poster=i=>'media/'+pad(Math.max(i+1,1))+'.webp';
let idx=0,mode='video',continuous=false,active=movie,highlight=-2,holdUntil=0,timer,pass=0;
let moving=false,objectUrl='',requestId=0;
function seekTo(seconds){
 const el=active, id=++requestId, token=pass;
 const valid=()=>id===requestId&&token===pass;
 function setTime(){
   if(!valid())return;
   el.currentTime=Math.min(seconds,el.duration-.05);
   holdUntil=0;sync(true);
 }
 async function position(){
  if(!valid())return;
  if(el.src.startsWith('blob:')||(el.seekable.length&&el.seekable.end(el.seekable.length-1)>seconds)){setTime();return}
  try{
   const response=await fetch(el.src,{cache:'force-cache'});
   if(!response.ok)throw new Error();
   const body=await response.blob();
   if(!valid())return;
   objectUrl=URL.createObjectURL(body);
   el.src=objectUrl;el.addEventListener('loadedmetadata',setTime,{once:true});
   el.load();attempt();
  }catch(e){if(valid())notify('暂时无法跳转，请稍后再试')}
 }
 if(el.readyState>=1)position();else el.addEventListener('loadedmetadata',position,{once:true});
}
function readID(){
 const hash=location.hash;
 if(hash==='#preview')return -1;
 const hit=hash.match(/^#n(\d{1,2})$/);
 return hit && +hit[1]<album.length?+hit[1]:0;
}
function address(i){
 const url=new URL(location.href);
 url.hash=i===null?'':i<0?'preview':'n'+i;
 return url.href;
}
function notify(text){
 clearTimeout(timer);$('toast').textContent=text;
 timer=setTimeout(()=>$('toast').textContent='',2350);
}
async function share(i){
 const url=address(i);
 try{
   await navigator.clipboard.writeText(url);
   notify(i===null?'跟唱本链接已复制':i<0?'串烧链接已复制':'单曲链接已复制');
 }catch(e){
   if(navigator.share){
    try{await navigator.share({title:'宝宝出发啦 · '+(i===null?'亲子跟唱本':i<0?'儿歌串烧':album[i].name),url});return}
    catch(ex){if(ex.name==='AbortError')return}
   }
   const box=$('manual'),input=box.querySelector('input');
   input.value=url;box.showModal();input.select();
 }
}
function showStage(){
 if($('stage').getBoundingClientRect().top<0||window.scrollY>95)$('stage').scrollIntoView({block:'start'});
}
function playAll(flag){
 continuous=flag;
 $('all').setAttribute('aria-pressed',flag);
 $('all').querySelector('span').textContent=flag?'取消连播':'全部连播';
}
function sync(force=false){
 if(idx<0)return;
 const p=active.currentTime/album[idx].bar;
 const line=Math.floor(p+.022)-1;
 if(!force&&highlight===line)return;
 highlight=line;
 const item=words.children[line];
 words.querySelector('.sing')?.classList.remove('sing');
 item?.classList.add('sing');
 if(Date.now()<holdUntil&&!force)return;
 if(p<1){words.scrollTop=0;return}
 if(item){
  let y=item.getBoundingClientRect().top-words.getBoundingClientRect().top+words.scrollTop;
  const top=Math.max(0,y-((words.clientHeight-item.offsetHeight)/2));
  words.scrollTo({top,behavior:force||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
}
function controls(){
 if(active===music){start.hidden=true;music.hidden=false;music.controls=true;movie.controls=false}
 else{start.hidden=moving||!movie.paused||movie.currentTime>0&&!movie.ended;movie.controls=start.hidden;music.hidden=true}
}
function attempt(){
 const snapshot=pass;
 moving=true; controls();err.hidden=true;
 active.play().catch(e=>{
  if(snapshot!==pass||e.name==='AbortError')return;
  moving=false;controls();
  if(e.name==='NotAllowedError')notify('轻点播放即可继续');
  else err.hidden=false;
 });
}
function select(i,m,autoplay=false,at=0,record=true){
 pass++;moving=false;holdUntil=0;highlight=-2;err.hidden=true;
 idx=i;mode=i<0?'video':m;
 movie.pause();music.pause();
 if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=""}
 active=mode==='video'?movie:music;
 const other=active===movie?music:movie;
 if(other.hasAttribute('src')){other.removeAttribute('src');other.load()}
 movie.poster=poster(idx);
 const track=album[idx],key=pad(idx+1);
 const url='media/'+key+(mode==='video'?'.mp4':mode==='band'?'-band.m4a':'.m4a');
 active.preload=autoplay||at?'auto':'none';
 active.src=url;
 if(at>0)seekTo(at);
 active.load();
 const zh=track?.name||'58 秒儿歌串烧';
 $('songName').textContent=zh;$('english').textContent=track?.title||'Baby on the Move';
 $('hint').textContent=track?.hint||'每看到一辆新车，试着和宝宝一起模仿它的声音。';
 $('arrangement').textContent=track?.desc||'12 首交通工具儿歌选段';
 $('shareOne').lastChild.textContent=idx<0?'分享串烧':'分享这首歌';
 $('lang').hidden=idx<0;document.querySelector('.modes').hidden=idx<0;
 $('lang').textContent=words.classList.contains('en')?'仅英文':'中英对照';
 $('lang').setAttribute('aria-pressed',!words.classList.contains('en'));
 document.querySelector('.lyrictop h2').lastChild.textContent=idx<0?'儿歌串烧':'跟着唱';
 document.title=record||location.hash ? zh+' · 宝宝出发啦':'宝宝出发啦 · 亲子跟唱本';
 for(const el of document.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',mode===el.dataset.mode);
 for(const [k,el] of Array.from($('tracks').children).entries())el.setAttribute('aria-current',k===idx);
 words.replaceChildren();
 if(track)track.lyrics.forEach(([en,cn],j)=>{
  const el=document.createElement('button'),translation=document.createElement('span'),english=document.createElement('b');
  english.textContent=en;english.lang='en';translation.textContent=cn;
  el.append(english,translation);
  el.title='从这句开始播放';
  el.onclick=()=>{
   seekTo((j+1)*track.bar-.10);
   attempt();
  };
  words.append(el);
 });
 else{
  const desc=document.createElement('p');desc.className='previewtext';
  desc.textContent='小火车翻过山坡，消防车接住小猫。听听哪一首最喜欢，再到下方选曲，跟宝宝一起唱。';
  words.append(desc);
 }
 words.scrollTop=0;
 if(record)history.replaceState(null,'',address(i));
 controls();if(autoplay)attempt();
}
for(const el of [movie,music]){
 el.addEventListener('timeupdate',()=>{if(el===active)sync()});
 el.addEventListener('playing',()=>{if(el===active){moving=false;err.hidden=true;controls()}});
 el.addEventListener('pause',()=>{if(el===active){moving=false;controls()}});
 el.addEventListener('ended',()=>{
  if(el!==active)return;
  if(continuous&&idx>=0&&idx<album.length-1)select(idx+1,mode,true);
  else{playAll(false);moving=false;controls()}
 });
 el.addEventListener('error',()=>{if(el===active&&el.hasAttribute('src')){moving=false;err.hidden=false;controls()}});
}
for(const e of ['wheel','touchstart','pointerdown'])words.addEventListener(e,()=>holdUntil=Date.now()+4700,{passive:true});
$('lang').onclick=()=>{
 const en=words.classList.toggle('en');
 $('lang').textContent=en?'仅英文':'中英对照';$('lang').setAttribute('aria-pressed',!en);sync(true);
};
$('retry').onclick=()=>select(idx,mode,true);
start.onclick=attempt;
$('previous').onclick=()=>select(idx<=0?album.length-1:idx-1,mode,true);
$('forward').onclick=()=>select((idx+1)%album.length,mode,true);
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
 const m=b.dataset.mode;
 if(m===mode){if(active.paused)attempt();return}
 select(idx,m,true,active.ended?0:active.currentTime);
});
$('all').onclick=()=>{
 if(continuous){playAll(false);notify('本首结束后停止播放');return}
 playAll(true);select(0,mode,true);showStage();
};
$('medley').onclick=()=>{playAll(false);select(-1,'video',true);showStage()};
$('shareAll').onclick=()=>share(null);$('shareOne').onclick=()=>share(idx);
album.forEach((track,i)=>{
 const b=document.createElement('button');
 b.className='track';
 b.innerHTML='<span class="thumb"><img alt="" loading="lazy" src="'+poster(i)+'"><small>'+clock(Math.round(14*track.bar))+'</small></span><strong></strong><span class="enname" lang="en"></span>';
 b.querySelector('strong').textContent=track.name;b.querySelector('.enname').textContent=track.vehicle;
 b.onclick=()=>{select(i,mode,true);showStage()};
 $('tracks').append(b);
});
window.addEventListener('hashchange',()=>{
 if(location.hash!=='#songs'){select(readID(),'video',false,0,false);showStage()}
});
select(readID(),'video',false,0,false);

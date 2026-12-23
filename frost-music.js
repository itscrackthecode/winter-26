// One user-provided soundtrack; no scene replay seek, no loop, no OS-volume change.
const audio=document.querySelector('#frost-music'),button=document.querySelector('#frost-sound-control'),label=button.querySelector('.frost-sound-label'),icon=button.querySelector('svg');
const cap=.18,fadeSeconds=5;let narrating=false;const targetVolume=()=>narrating?.075:cap;const sceneEl=document.querySelector('#scene'),opening=document.querySelector('#frost-opening'),beginButton=document.querySelector('#frost-begin'),beginLabel=opening.querySelector('.frost-begin-ready');let started=false,sceneReady=false,scenePaused=false,resumeWhenSceneRuns=false;let ctx=null,gain=null,source=null,mode='none',intent=0,fadeTimer=null,finished=false,manualPaused=false,pending=false,gestureUsed=false,initialWaiting=false;
const clock=()=>performance.now();
function stopFade(){if(fadeTimer!==null){clearInterval(fadeTimer);fadeTimer=null;}}
function safeVolume(v){try{audio.volume=Math.max(0,Math.min(1,v));return Math.abs(audio.volume-v)<.001;}catch(_){return false;}}
function state(name){button.dataset.state=name;const playing=name==='playing',ended=name==='ended',unavailable=name==='unavailable';label.textContent=playing?'Music':ended?'Music finished':unavailable?'Music unavailable':name==='scene-paused'?'Music paused':'Play music';button.setAttribute('aria-label',playing?'Pause background music':ended?'Background music finished':unavailable?'Background music unavailable':name==='scene-paused'?'Keep music paused when the scene resumes':'Play background music');button.title=button.getAttribute('aria-label');button.setAttribute('aria-pressed',String(playing));button.disabled=ended||unavailable;
 icon.innerHTML=playing?'<path d="M9 6h2v12H9zM14 6h2v12h-2z" fill="currentColor" stroke="none"/>':'<path d="M10 17V6l9-2v11M10 17c0 1.4-1.6 2.5-3.5 2.5S3 18.7 3 17.3s1.6-2.5 3.5-2.5 3.5.8 3.5 2.2ZM19 15c0 1.4-1.6 2.5-3.5 2.5S12 16.7 12 15.3s1.6-2.5 3.5-2.5 3.5.8 3.5 2.2Z"/>';}
function zero(){stopFade();if(mode==='gain'&&gain){gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setValueAtTime(0,ctx.currentTime);}else safeVolume(0);}
function initialize(){
 const Context=window.AudioContext||window.webkitAudioContext;
 // Route the same-origin media element through exactly one hardware-independent
 // gain stage BEFORE any play request. Zero is established before connecting output.
 if(Context)try{ctx=new Context();gain=ctx.createGain();gain.gain.value=0;source=ctx.createMediaElementSource(audio);source.connect(gain);gain.connect(ctx.destination);safeVolume(1);mode='gain';return true;}catch(error){safeVolume(0);return false;}
 // Conservative element-volume fallback: never use it on iOS-like devices,
 // where the setter can be ignored; refuse sound when safe gain is unavailable.
 const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent||'')||(/Mac/i.test(navigator.platform||'')&&(navigator.maxTouchPoints||0)>1);
 if(!ios&&safeVolume(0)){mode='element';return true;}return false;
}
function fade(token){zero();if(mode==='gain'){const at=ctx.currentTime;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(targetVolume(),at+fadeSeconds);return;}
 const start=clock();fadeTimer=setInterval(()=>{if(token!==intent||audio.paused||audio.ended){stopFade();return;}const q=Math.min(1,(clock()-start)/(fadeSeconds*1000));if(!safeVolume(targetVolume()*q)){audio.pause();zero();state('unavailable');}if(q>=1)stopFade();},40);}
async function play(gesture=false){
 if(finished||pending||mode==='none'||scenePaused)return;const token=++intent;pending=true;manualPaused=false;zero();
 try{
  // On an actual interaction both resume() and play() are requested in that
  // activation call stack; do not await one before requesting the other.
  const resumed=mode==='gain'&&ctx.state!=='running'?ctx.resume():Promise.resolve();
  const playback=audio.play();await Promise.all([resumed,playback]);if(token!==intent)return;
  if(audio.paused||audio.ended||(mode==='gain'&&ctx.state!=='running')){audio.pause();zero();state('ready');return;}
  state('playing');window.dispatchEvent(new Event('frost:music-playing'));fade(token);
 }catch(error){if(token!==intent)return;audio.pause();zero();state(audio.error?'unavailable':'ready');}
 finally{if(token===intent)pending=false;}
}
function firstGesture(e){if(!started||scenePaused||e.isTrusted===false||finished||manualPaused||gestureUsed||mode==='none'||!audio.paused||pending)return;if(e.target?.closest?.('#frost-sound-control'))return;if(e.type==='keydown'&&(e.code==='Space'||[' ','Shift','Alt','Control','Meta','Escape'].includes(e.key)))return;
 gestureUsed=true;initialWaiting=false;play(true);}
document.addEventListener('pointerup',firstGesture,{passive:true});document.addEventListener('keydown',firstGesture,{passive:true});
button.addEventListener('click',()=>{if(!started||finished||audio.error||mode==='none')return;initialWaiting=false;gestureUsed=true;
 if(scenePaused){manualPaused=!manualPaused;resumeWhenSceneRuns=!manualPaused;state(manualPaused?'ready':'scene-paused');return;}
 if(!audio.paused||pending){intent++;pending=false;manualPaused=true;resumeWhenSceneRuns=false;zero();audio.pause();state('ready');}else{manualPaused=false;play(true);}});
 // The scene dispatches this synchronously in the actual Space keyboard stack.
 // Preserve media currentTime; no seek/restart. Explicit music stop wins.
 window.addEventListener('frost:playback',event=>{
  const pause=!!event.detail?.paused;if(!started||scenePaused===pause)return;scenePaused=pause;
  if(pause){resumeWhenSceneRuns=!manualPaused&&!finished&&!audio.error&&mode!=='none';intent++;pending=false;zero();audio.pause();if(!finished&&!audio.error)state(resumeWhenSceneRuns?'scene-paused':'ready');}
  else{const resume=resumeWhenSceneRuns&&!manualPaused&&!finished&&!audio.error;resumeWhenSceneRuns=false;if(resume)play(true);}
 });
window.addEventListener('frost:narration',event=>{const active=!!event.detail?.active;if(active===narrating)return;narrating=active;if(audio.paused||finished||pending||mode==='none')return;stopFade();const goal=targetVolume(),seconds=active?.32:.68;if(mode==='gain'&&gain){const at=ctx.currentTime,value=Math.max(0,Math.min(cap,gain.gain.value));gain.gain.cancelScheduledValues(at);gain.gain.setValueAtTime(value,at);gain.gain.linearRampToValueAtTime(goal,at+seconds);}else{const from=Math.max(0,Math.min(cap,audio.volume)),start=clock(),token=intent;fadeTimer=setInterval(()=>{if(token!==intent||audio.paused||finished){stopFade();return;}const q=Math.min(1,(clock()-start)/(seconds*1000));if(!safeVolume(from+(goal-from)*q)){audio.pause();zero();state('unavailable');}if(q===1)stopFade();},40);}});
audio.addEventListener('ended' ,()=>{finished=true;resumeWhenSceneRuns=false;pending=false;intent++;zero();state('ended');window.dispatchEvent(new Event('frost:music-ended'));});audio.addEventListener('pause',()=>{zero();if(!finished&&!pending&&!audio.error)state(scenePaused&&!manualPaused?'scene-paused':'ready');});audio.addEventListener('error',()=>{pending=false;intent++;zero();state('unavailable');});
audio.loop=false;state('ready');
if(!initialize())state('unavailable');
// Hold both the scene and the soundtrack until the same deliberate gesture.
// The first rendered frost frame announces readiness, so a press never starts
// music while GPU compilation is still blocking the visual intro.
const mobileOpening=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'')||((navigator.maxTouchPoints||0)>0&&matchMedia('(pointer: coarse)').matches);
function ready(){if(sceneReady)return;sceneReady=true;if(mobileOpening&&window.__frostMobileGraphicsUnavailable){opening.hidden=true;return;}beginButton.disabled=false;opening.classList.add('is-ready');beginLabel.textContent='Press Space or tap to begin';}
window.addEventListener('frost:ready',ready,{once:true});if(window.__frostSceneReady)ready();
function begin(e){if(!sceneReady||started||e?.isTrusted===false||(mobileOpening&&window.__frostMobileGraphicsUnavailable))return;if(e?.cancelable)e.preventDefault();started=true;sceneEl.classList.add('frost-started');opening.classList.add('is-leaving');opening.setAttribute('aria-hidden','true');beginButton.disabled=true;
 // Both requests are made in the trusted click/keypress stack before any await.
 // Audio policy may still reject, in which case ordinary-gesture fallback remains.
 if(mode!=='none')play(true);window.__frostExperienceStarted=true;window.dispatchEvent(new Event('frost:begin'));
 try{sceneEl.focus({preventScroll:true});}catch(_){}
 setTimeout(()=>{opening.hidden=true;},720);
}
beginButton.addEventListener('click',begin);
if(mobileOpening){opening.addEventListener('click',begin);opening.addEventListener('pointerup',e=>{if(e.pointerType==='touch'||e.pointerType==='pen')begin(e);},{passive:false});}
document.addEventListener('keydown',e=>{if(started||e.repeat||!(e.code==='Space'||e.key==='Enter'||e.key===' '))return;e.preventDefault();e.stopImmediatePropagation();if(sceneReady)begin(e);},true);

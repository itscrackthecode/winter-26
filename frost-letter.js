// Private, silent letter presentation. No speech synthesis or soundtrack changes.
const dialog=document.querySelector('#frost-letter'),closeButton=document.querySelector('#frost-letter-close'),trigger=document.querySelector('#frost-gift-keyboard'),scene=document.querySelector('#scene');
let pending=false,visible=false,timer=null;
const notify=kind=>window.dispatchEvent(new CustomEvent('frost:letter',{detail:{kind}}));
function show(){if(!pending)return;pending=false;timer=null;visible=true;try{dialog.showModal();}catch(_){dialog.setAttribute('open','');}dialog.setAttribute('aria-modal','true');dialog.scrollTop=0;notify('visible');closeButton.focus({preventScroll:true});}
function open(){if(pending||visible)return false;pending=true;notify('opening');timer=setTimeout(show,690);return true;}
function close(){if(!pending&&!visible)return;if(timer!==null){clearTimeout(timer);timer=null;}pending=false;visible=false;if(dialog.open){try{dialog.close();}catch(_){dialog.removeAttribute('open');}}notify('closed');if(!trigger.hidden)trigger.focus({preventScroll:true});else scene.focus({preventScroll:true});}
closeButton.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(visible)close();});
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}e.stopPropagation();});
trigger.addEventListener('click',()=>notify('request'));window.addEventListener('frost:gift-open',open);window.addEventListener('frost:gift-reset',close);

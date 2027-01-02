// Only an explicitly configured production host can instantiate a single
// responsive, lazy, sandboxed tool banner. Never read inputs, query strings,
// storage or user files, and never grant popup/top-navigation permissions.
export function initToolBanner() {
  const slot=document.querySelector('[data-tool-banner-host]');
  if(!slot||slot.dataset.bannerStarted||location.protocol!=='https:'||
      location.hostname!==slot.dataset.toolBannerHost||navigator.onLine===false)return false;
  const mount=slot.querySelector('[data-banner-mount]');
  if(!mount)return false;
  slot.hidden=false;
  const width=slot.clientWidth;
  const template=(width>=728&&slot.querySelector('template[data-banner-size="desktop"]'))||
    (width>=320&&slot.querySelector('template[data-banner-size="mobile"]'));
  if(!template){slot.hidden=true;return false;}
  const source=template.content.firstElementChild;
  if(!source||source.tagName!=='IFRAME'||source.getAttribute('sandbox')!=='allow-scripts'||
      source.getAttribute('referrerpolicy')!=='no-referrer'||!source.hasAttribute('srcdoc')){
    slot.hidden=true;return false;
  }
  slot.dataset.bannerStarted='1';
  mount.style.minHeight=source.getAttribute('height')+'px';
  let mounted=false;
  const show=()=>{
    if(mounted||!slot.isConnected||navigator.onLine===false)return;
    // Do not create a second impression on resize or re-initialization.
    if(slot.clientWidth<Number(source.getAttribute('width'))){slot.hidden=true;return;}
    mounted=true;
    mount.append(template.content.cloneNode(true));
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        observer.disconnect();show();
      }
    },{threshold:0.01});
    observer.observe(slot);
  }else show();
  return true;
}

// Build-only placement configuration. Existing publisher codes are public
// integration data, not credentials. Never assume approval for a new host:
// the provider approves website + ad-unit combinations in its dashboard.
const escapeHtml = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

export const legacyDiscoveryPlacement = Object.freeze({
  host:'i-have-tools.vercel.app',
  desktop:{key:'8a49e8a293494f686a7dcc89c204d681',src:'https://bauval.org/22/8a49e8a293494f686a7dcc89c204d681',width:728,height:90},
  mobile:{key:'df402d27428cac33b09998c271faff60',src:'https://bauval.org/22/df402d27428cac33b09998c271faff60',width:320,height:50},
  native:{key:'e9342f519295ddf0b0b822795064750c',src:'https://bauval.org/21/e9342f519295ddf0b0b822795064750c'},
});

// Populate this only with publisher-approved, owner-confirmed code for the
// EXACT production hostname. No default, invented key or legacy-domain reuse.
// Adsterra website 6335992: approved, verified in publisher dashboard on
// 2027-01-02. Active display units only; no adult, native or popunder units.
export const approvedToolBanners = Object.freeze({
  'tools.oopssecurity.in':{
    host:'tools.oopssecurity.in',approved:true,
    desktop:{key:'df2452e0b38848997e687ce4c116d76f',src:'https://bauval.org/22/df2452e0b38848997e687ce4c116d76f',providerHost:'bauval.org',width:728,height:90},
    mobile:{key:'4a6a9f160deb1bd4f69a4e2b4ab66ce4',src:'https://bauval.org/22/4a6a9f160deb1bd4f69a4e2b4ab66ce4',providerHost:'bauval.org',width:320,height:50},
  },
});

const validZone=(zone,width,height)=>{
  if(!zone||zone.width!==width||zone.height!==height||!/^([a-f0-9]{32})$/i.test(zone.key||''))return false;
  try{
    const src=new URL(zone.src);
    return src.protocol==='https:'&&!src.username&&!src.password&&!src.hash&&src.hostname===zone.providerHost;
  }catch{return false;}
};

function bannerFrame(zone,{legacyPopups=false}={}){
  const doc='<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>body{margin:0;text-align:center;overflow:hidden}</style></head><body><script>var atOptions='+JSON.stringify({key:zone.key,format:'iframe',height:zone.height,width:zone.width,params:{}}).replace(/</g,'\\u003c')+';</script><script data-cfasync="false" src="'+escapeHtml(zone.src)+'"></script></body></html>';
  const sandbox=legacyPopups?'allow-scripts allow-popups allow-popups-to-escape-sandbox':'allow-scripts';
  return '<iframe title="Advertisement" width="'+zone.width+'" height="'+zone.height+'" loading="lazy" sandbox="'+sandbox+'" referrerpolicy="no-referrer" srcdoc="'+escapeHtml(doc)+'"></iframe>';
}

// Preserve the old discovery placement exactly as an old-host-only record.
// The new production host never automatically inherits these third-party
// codes. Do not attach a legacy native/popup-capable placement to tool pages.
export function renderDiscoveryAds(host,bodyClass){
  if(host!==legacyDiscoveryPlacement.host||!['page-home','page-category'].includes(bodyClass))return '';
  const c=legacyDiscoveryPlacement;
  const nativeDoc='<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>body{margin:0}</style></head><body><script async src="'+escapeHtml(c.native.src)+'"></script><div id="container-'+escapeHtml(c.native.key)+'"></div></body></html>';
  const native='<iframe class="native-ad-frame" title="Sponsored content" width="960" height="260" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="'+escapeHtml(nativeDoc)+'"></iframe>';
  return '<aside class="ad-band" aria-label="Advertisement"><p class="ad-label">Advertisement</p><div class="ad-desktop">'+bannerFrame(c.desktop,{legacyPopups:true})+'</div><div class="ad-mobile">'+bannerFrame(c.mobile,{legacyPopups:true})+'</div><div class="ad-native">'+native+'</div></aside>';
}

export function renderToolBanner(host,approval=approvedToolBanners[host]){
  // Fail closed: exact host, explicit verified approval, valid dimensions and
  // publisher script origin. A missing mobile/desktop variant is allowed;
  // the browser selects exactly one fitting approved banner or shows none.
  if(!approval||approval.approved!==true||approval.host!==host)return '';
  const desktop=validZone(approval.desktop,728,90)?approval.desktop:null;
  const mobile=validZone(approval.mobile,320,50)?approval.mobile:null;
  if(!desktop&&!mobile)return '';
  const template=(name,zone)=>zone?'<template data-banner-size="'+name+'">'+bannerFrame(zone)+'</template>':'';
  // Templates are inert. No script/iframe request is made until an exact
  // production HTTPS hostname and actual visible, fitting slot are verified.
  return '<aside class="ad-band tool-banner" aria-label="Advertisement" data-tool-banner-host="'+escapeHtml(host)+'" hidden><p class="ad-label">Advertisement</p><div class="tool-banner-mount" data-banner-mount></div>'+template('desktop',desktop)+template('mobile',mobile)+'</aside>';
}

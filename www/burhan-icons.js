/* BURHAN icon set v1: duotone line icons (24x24), used by the Stage 1 design layer. */
(function(){
const G={
 dashboard:'<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>',
 pos:'<rect x="5" y="2.5" width="14" height="19" rx="2.8"/><rect x="8" y="5.5" width="8" height="4" rx="1" class="f"/><path d="M8.5 13.2h.01M12 13.2h.01M15.5 13.2h.01M8.5 16.8h.01M12 16.8h.01M15.5 16.8h.01"/>',
 charging:'<path d="M13.2 2.5 5 13.5h6.2l-1 8 8.3-11.2h-6.3z" class="f"/>',
 products:'<path d="M2.5 16V9.6c0-.6.5-1 1.1-.9l3.3.6c.5.1.9.5 1 1l.3 1.1c.1.5.7.7 1.1.4l2-1.3c.4-.2.8-.2 1.1 0l5.2 3.7c.4.3.9.5 1.4.5l1.8.3c.8.1 1.4.8 1.4 1.6v1c0 .6-.4 1-1 1H3.5a1 1 0 0 1-1-1z" class="f"/><path d="M2.5 16.4h19M12.4 11.4l.9 1.3M14.6 12.9l.9 1.3"/>',
 lending:'<circle cx="9" cy="7.5" r="3.3"/><path d="M3 20c.6-3.4 3-5.6 6-5.6s5.4 2.2 6 5.6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6M18 14.6c1.9.7 3 2.5 3.4 5.4"/>',
 more:'<rect x="3.5" y="3.5" width="7" height="7" rx="2" class="f"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" class="f"/>',
 inventory:'<path d="M20.5 7.5 12 3 3.5 7.5v9L12 21l8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /><path d="M7.8 5.2l8.5 4.6" />',
 reports:'<path d="M4 20.5h16"/><rect x="5" y="12" width="3.2" height="6" rx="1" class="f"/><rect x="10.4" y="8" width="3.2" height="10" rx="1" class="f"/><rect x="15.8" y="4" width="3.2" height="14" rx="1" class="f"/>',
 expenses:'<path d="M4 7.5a2 2 0 0 1 2-2h12.5v3.5"/><rect x="3.5" y="7.5" width="17" height="12.5" rx="2.3"/><path d="M16.2 13.8h2.3"/>',
 credit:'<rect x="2.5" y="5" width="19" height="14" rx="2.6"/><path d="M2.5 9.6h19" /><path d="M6 15h4.2"/>',
 history:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 sale:'<circle cx="9" cy="19.6" r="1.4" class="f"/><circle cx="17.5" cy="19.6" r="1.4" class="f"/><path d="M2.5 3.5h2.6l2.2 11.3h11.2l2-8H6.2"/>',
 receipt:'<path d="M6 2.8h12v18.4l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/>',
 user:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6.4 7.5-6.4s6.7 2.4 7.5 6.4"/>',
 staff:'<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20c.7-3.6 3.1-5.8 6.2-5.8 1.6 0 3 .5 4.1 1.5"/><circle cx="17.5" cy="15.5" r="2.4"/><path d="M17.5 11.6v1.5M17.5 17.9v1.5M21.4 15.5h-1.5M15.1 15.5h-1.5"/>',
 backup:'<path d="M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.6a4 4 0 0 1-.5 9.9"/><path d="M12 20.5v-8M9 15.3l3-3 3 3"/>',
 storage:'<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
 cloud:'<path d="M7 19a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.1 4 4 0 0 1 17.5 19z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
 moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
 auto:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" class="f"/>',
 bell:'<path d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9M10 20.5a2 2 0 0 0 4 0"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3" class="f"/>',
 eyeOff:'<path d="M3.5 3.5l17 17M10 5.7c.6-.1 1.3-.2 2-.2 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 6.8C3.9 8.5 2.5 12 2.5 12S6 18.5 12 18.5c1.7 0 3.2-.5 4.5-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
 cart:'<circle cx="9" cy="19.6" r="1.4" class="f"/><circle cx="17.5" cy="19.6" r="1.4" class="f"/><path d="M2.5 3.5h2.6l2.2 11.3h11.2l2-8H6.2"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 minus:'<path d="M5 12h14"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 chev:'<path d="M9 5l7 7-7 7"/>',
 edit:'<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
 adjust:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 restock:'<path d="M20.5 7.5 12 3 3.5 7.5v9L12 21l8.5-4.5z"/><path d="M12 15.5v-6M9.3 12 12 9.3l2.7 2.7"/>',
 alert:'<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3h.01"/>',
 whatsapp:'<path d="M4 20l1.2-3.9A8.5 8.5 0 1 1 8 19z"/><path d="M9 8.5c0 3.5 2.8 6.5 6.5 6.5l1-1.6-2-1-1 .9a5 5 0 0 1-2.8-2.8l.9-1-1-2z" class="f"/>',
 share:'<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.3 10.8 7-3.6M8.3 13.2l7 3.6"/>',
 tag:'<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.5" class="f"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="12" rx="2.2"/><path d="M15.5 8.5V5.8a2 2 0 0 0-2-2H6.3a2 2 0 0 0-2 2v8.7a2 2 0 0 0 2 2h2.2"/>',
 camera:'<path d="M3.5 8.2c0-1 .8-1.8 1.8-1.8h2.3l1.6-2.4h5.6l1.6 2.4h2.3c1 0 1.8.8 1.8 1.8v9.6c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8z"/><circle cx="12" cy="12.8" r="3.6"/>',
 image:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><circle cx="9" cy="9.6" r="1.7"/><path d="M4 17.5l5-5 3.6 3.6 2.4-2.4 5 4.6"/>',
 bag:'<path d="M5 8h14l-1 12.2H6z"/><path d="M9 10.5V6.8a3 3 0 0 1 6 0v3.7"/>',
 trash:'<path d="M4.5 6.8h15M9.5 6.8V4.5h5v2.3M6.5 6.8l.9 13h9.2l.9-13M10 10.5v6M14 10.5v6"/>',
 shop:'<path d="M4 9.5V20h16V9.5"/><path d="M3 9.5l1.6-5h14.8l1.6 5a2.6 2.6 0 0 1-5.1.6 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-5 0A2.6 2.6 0 0 1 3 9.5z"/><path d="M10 20v-5h4v5"/>',
 star:'<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
 starFill:'<path fill="currentColor" d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>'
};
const C={dashboard:'#E0963A',pos:'#4AB3E0',charging:'#F2B33D',products:'#E0963A',lending:'#3BCB8B',more:'#F2B33D',inventory:'#F2B33D',reports:'#4AB3E0',expenses:'#F26D6D',credit:'#B48CF2',history:'#8DA1B4',sale:'#E0963A',receipt:'#F2B33D',user:'#4AB3E0',staff:'#3BCB8B',backup:'#4AB3E0',storage:'#B48CF2',cloud:'#4AB3E0',sun:'#F2B33D',moon:'#8DA1B4',auto:'#E0963A',bell:'#F2B33D',menu:'#8DA1B4',eye:'#8DA1B4',eyeOff:'#8DA1B4',cart:'#E0963A',search:'#8DA1B4',plus:'#E0963A',minus:'#8DA1B4',check:'#3BCB8B',close:'#8DA1B4',back:'#8DA1B4',chev:'#8DA1B4',edit:'#E0963A',adjust:'#4AB3E0',restock:'#3BCB8B',alert:'#F2B33D',whatsapp:'#3BCB8B',share:'#4AB3E0',tag:'#E0963A',clock:'#8DA1B4'};
function svg(key,opt){opt=opt||{};const c=opt.color||C[key]||'#F2B33D',g=G[key]||G.more,tile=opt.tile!==false;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${tile?`<rect x="1" y="1" width="46" height="46" rx="14" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-opacity=".35"/>`:''}<g transform="translate(${tile?12:0} ${tile?12:0}) scale(${tile?1:2})" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><style>.f{fill:${c};fill-opacity:.28}</style>${g}</g></svg>`;}
function uri(key,opt){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(key,opt));}
function raw(key){return G[key]||'';}
window.BURHAN_ICONS={svg,uri,raw,keys:Object.keys(G),colors:C};
})();

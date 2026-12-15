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
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>'
};
const C={dashboard:'#E0963A',pos:'#4AB3E0',charging:'#F2B33D',products:'#E0963A',lending:'#3BCB8B',more:'#F2B33D',inventory:'#F2B33D',reports:'#4AB3E0',expenses:'#F26D6D',credit:'#B48CF2',history:'#8DA1B4',sale:'#E0963A',receipt:'#F2B33D',user:'#4AB3E0',staff:'#3BCB8B',backup:'#4AB3E0',storage:'#B48CF2',cloud:'#4AB3E0',sun:'#F2B33D',moon:'#8DA1B4',auto:'#E0963A',bell:'#F2B33D',menu:'#8DA1B4'};
function svg(key,opt){opt=opt||{};const c=opt.color||C[key]||'#F2B33D',g=G[key]||G.more,tile=opt.tile!==false;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${tile?`<rect x="1" y="1" width="46" height="46" rx="14" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-opacity=".35"/>`:''}<g transform="translate(${tile?12:0} ${tile?12:0}) scale(${tile?1:2})" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><style>.f{fill:${c};fill-opacity:.28}</style>${g}</g></svg>`;}
function uri(key,opt){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(key,opt));}
function raw(key){return G[key]||'';}
window.BURHAN_ICONS={svg,uri,raw,keys:Object.keys(G),colors:C};
})();

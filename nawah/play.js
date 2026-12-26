(function(){
  try{
    var q=new URLSearchParams(location.search);
    if(!q.get('scene')) return;
    var st=document.createElement('style');
    st.textContent=
      'html.nawah-play #boot,html.nawah-play #error,html.nawah-play #fpsBadge,html.nawah-play #hud,html.nawah-play #hub,html.nawah-play #settingsPanel,html.nawah-play #placeBar,html.nawah-play #storeOverlay,html.nawah-play #selMark{display:none!important}'+
      'html.nawah-play #editor-root *{visibility:hidden!important;pointer-events:none!important}'+
      'html.nawah-play #canvas,html.nawah-play #canvas *{visibility:visible!important;pointer-events:auto!important}'+
      'html.nawah-play #canvas{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:5!important}';
    document.head.appendChild(st);
    var n=0;
    var iv=setInterval(function(){
      n++;
      try{
        if(n>400){clearInterval(iv);return;}
        var M=window.nawahEditorApp&&window.nawahEditorApp.getModule?window.nawahEditorApp.getModule():null;
        if(!M||typeof M._NawahPlayStart!=='function') return;
        if(!window.__nawahSawGeometry) return;
        clearInterval(iv);
        try{M._NawahPlayStart();}catch(e){}
        document.documentElement.classList.add('nawah-play');
        setTimeout(function(){window.dispatchEvent(new Event('resize'));},120);
        setTimeout(function(){window.dispatchEvent(new Event('resize'));},900);
      }catch(e){}
    },250);
  }catch(e){}
})();

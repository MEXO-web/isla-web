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

    var S={fx:0,fy:0,px:-20,py:3.39,pz:-97,jump:0,inCar:false,cx:0,cz:-97,ch:0,cv:0,last:0,node:null,car:null,ready:false};

    function cl(v,a,b){return v<a?a:(v>b?b:v);}
    function nm(M,i){ try{ return M.UTF8ToString(M._NawahNodeName(i)); }catch(e){ return ""; } }
    function pick(M,re,last){ var hit=null; var n=M._NawahNodeCount(); for(var i=0;i<n;i++){ var s=nm(M,i); if(re.test(s)){ hit=s; if(!last) break; } } return hit; }
    function setNode(M,name,x,y,z){ try{ return M.ccall("NawahSetNodePosition","number",["string","number","number","number"],[name,x,y,z]); }catch(e){ return 0; } }
    function setCam(M,ex,ey,ez,tx,ty,tz){ try{ M._NawahSetCameraPosition(ex,ey,ez); M._NawahSetCameraTarget(tx,ty,tz); }catch(e){} }

    function install(M){
      if(M.__nawahGame) return;
      M.__nawahGame=true;
      var orig=M._NawahInputMove;
      M._NawahInputMove=function(a,b,c,d){ S.fx=a; S.fy=b; if(orig) try{ orig(a,b,c,d); }catch(e){} return 1; };
      M._NawahJump=function(){ if(S.jump<=0) S.jump=0.7; return 1; };
      M._NawahEnterVehicle=function(){ S.inCar=true; return 1; };
      M._NawahVehicleDrive=function(){ return 1; };
      M._NawahFire=function(){ return 1; };
      M._NawahHorn=function(){ return 1; };
      S.node=pick(M,/person-a/ ,true) || pick(M,/person/,true);
      S.car=pick(M,/Aventador-lite/,false);
      S.ready=!!S.node;
      function tick(){
        requestAnimationFrame(tick);
        if(!S.ready) return;
        var now=performance.now();
        var dt=S.last?Math.min(0.06,(now-S.last)/1000):0.016; S.last=now;
        if(S.inCar && S.car){
          var sp=6.0;
          S.cx = cl(S.cx + S.fy*sp*dt,-28,28); S.cz = cl(S.cz + S.fx*sp*dt,-104,-90);
          setNode(M,S.car,S.cx,3.39,S.cz);
          setCam(M,S.cx-5.5,3.39+2.2,S.cz, S.cx,3.39+1.0,S.cz);
          return;
        }
        var sp=2.6;
        S.px = cl(S.px + S.fy*sp*dt,-28,28); S.pz = cl(S.pz + S.fx*sp*dt,-104,-90);
        var y=3.39;
        if(S.jump>0){ S.jump-=dt; var t=1-(S.jump/0.7); y=3.39+1.2*4*t*(1-t); }
        setNode(M,S.node,S.px,y,S.pz);
        setCam(M,S.px-4.5,3.39+1.7,S.pz, S.px,3.39+1.2,S.pz);
      }
      requestAnimationFrame(tick);
    }

    var n=0;
    var iv=setInterval(function(){
      n++;
      try{
        if(n>400){ clearInterval(iv); return; }
        var M=window.Module;
        if(!M||typeof M._NawahPlayStart!=='function') return;
        if(!window.__nawahSawGeometry) return;
        clearInterval(iv);
        install(M);
        try{ M._NawahPlayStart(); }catch(e){}
        document.documentElement.classList.add('nawah-play');
        setTimeout(function(){ window.dispatchEvent(new Event('resize')); },120);
        setTimeout(function(){ window.dispatchEvent(new Event('resize')); },900);
      }catch(e){}
    },250);
  }catch(e){}
})();

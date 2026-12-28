(function(){
  try{
    var q=new URLSearchParams(location.search);
    if(!q.get('scene')) return;
    /* Play is started by the URL, not by geometry appearing. This page is also
       the editor: it loads a scene in order to edit it, and auto-starting play
       on top of it puts html.nawah-play on the document, which hides every
       child of #editor-root and makes each edit fail with nodeError 'playing'.
       Only an explicit play=1 turns this page into the game. */
    var WANTS_PLAY = q.get('play') === '1';
    var st=document.createElement('style');
    st.textContent=
      'html.nawah-play #boot,html.nawah-play #error,html.nawah-play #fpsBadge,html.nawah-play #hud,html.nawah-play #hub,html.nawah-play #settingsPanel,html.nawah-play #placeBar,html.nawah-play #storeOverlay,html.nawah-play #selMark{display:none!important}'+
      'html.nawah-play #editor-root *{visibility:hidden!important;pointer-events:none!important}'+
      'html.nawah-play #canvas,html.nawah-play #canvas *{visibility:visible!important;pointer-events:auto!important}'+
      'html.nawah-play #canvas{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:5!important}';
    var rot=document.createElement('div');
    rot.id='nawah-rotate';
    rot.textContent='لف الموبايل بالعرض';
    rot.style.cssText='position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#0b1020;color:#fff;font:600 20px/1.4 system-ui;z-index:2147482500;text-align:center;padding:24px';
    document.body.appendChild(rot);
    var mq=window.matchMedia('(orientation: portrait)');
    var syncRot=function(){ rot.style.display = (mq.matches && window.innerWidth<900) ? 'flex' : 'none'; };
    mq.addEventListener?mq.addEventListener('change',syncRot):mq.addListener(syncRot);
    window.addEventListener('resize',syncRot); syncRot();
    document.head.appendChild(st);

    var S={fx:0,fy:0,px:-20,py:3.39,pz:-97,jump:0,inCar:false,cx:0,cz:-97,last:0,node:null,car:null,ready:false,
           yaw:0,pitch:0,camDist:5.0,drag:false,lx:0,ly:0,speed:0,carYaw:0};

    var SENS=0.0026, DESIRED=5.0, MIN_DIST=2.2, CAM_H=1.7, PITCH_MAX=1.45, PUSH=9.0;

    function cl(v,a,b){return v<a?a:(v>b?b:v);}
    function nm(M,i){ try{ return M.UTF8ToString(M._NawahNodeName(i)); }catch(e){ return ""; } }
    function pick(M,re,last){ var hit=null; var n=M._NawahNodeCount(); for(var i=0;i<n;i++){ var s=nm(M,i); if(re.test(s)){ hit=s; if(!last) break; } } return hit; }
    function setNode(M,name,x,y,z){ try{ return M.ccall("NawahSetNodePosition","number",["string","number","number","number"],[name,x,y,z]); }catch(e){ return 0; } }
    function setRot(M,name,rad){ try{ return M.ccall("NawahSetNodeRotation","number",["string","number"],[name,rad]); }catch(e){ return 0; } }
    function setCam(M,ex,ey,ez,tx,ty,tz){ try{ M._NawahSetCameraPosition(ex,ey,ez); M._NawahSetCameraTarget(tx,ty,tz); }catch(e){} }
    function probe(M,x,y,z){ try{ return M._NawahOverlapBox(x-0.3,y-0.3,z-0.3,x+0.3,y+0.3,z+0.3); }catch(e){ return 0; } }

    function look(dx,dy){
      S.yaw   -= dx*SENS;
      S.pitch -= dy*SENS;
      S.pitch = cl(S.pitch,-PITCH_MAX,PITCH_MAX);
    }

    function install(M){
      if(M.__nawahGame) return;
      M.__nawahGame=true;
      var orig=M._NawahInputMove;
      M._NawahInputMove=function(a,b,c,d){ S.fx=a; S.fy=b; if(orig) try{ orig(a,b,c,d); }catch(e){} return 1; };
      var origLook=M._NawahInputLook;
      M._NawahInputLook=function(a,b){ look(a||0,b||0); return 1; };
      M._NawahJump=function(){ if(S.jump<=0) S.jump=0.7; return 1; };
      M._NawahEnterVehicle=function(){ if(!S.car) return 0; S.inCar=true; S.carYaw=S.yaw; S.speed=0; return 1; };
      M._NawahExitVehicle=function(){ if(!S.inCar) return 0; S.inCar=false; S.px=S.cx-1.8; S.pz=S.cz; return 1; };
      M._NawahVehicleDrive=function(){ return 1; };
      M._NawahFire=function(){ return 1; };
      M._NawahHorn=function(){ return 1; };
      M.NawahLookYaw=function(){ return S.yaw; };
      M.NawahLookPitch=function(){ return S.pitch; };
      M.NawahCamDistance=function(){ return S.camDist; };

      var cv=document.getElementById('canvas')||document.querySelector('canvas');
      function down(e){ if(e.target!==cv) return; S.drag=true; S.lx=e.clientX; S.ly=e.clientY; }
      function move(e){ if(!S.drag) return; var dx=e.clientX-S.lx, dy=e.clientY-S.ly; S.lx=e.clientX; S.ly=e.clientY; look(dx,dy); }
      function up(){ S.drag=false; }
      window.addEventListener('pointerdown',down,true);
      window.addEventListener('pointermove',move,true);
      window.addEventListener('pointerup',up,true);
      window.addEventListener('pointercancel',up,true);

      S.node=pick(M,/person-a/ ,true) || pick(M,/person/,true);
      S.car=pick(M,/car-|240z|datsun|carrera/,false);
      S.ready=!!S.node;

      function tick(){
        requestAnimationFrame(tick);
        if(!S.ready) return;
        var now=performance.now();
        var dt=S.last?Math.min(0.06,(now-S.last)/1000):0.016; S.last=now;
        var cp=Math.cos(S.pitch), sp2=Math.sin(S.pitch);
        var fx=Math.cos(S.yaw), fz=Math.sin(S.yaw);
        var rx=Math.sin(S.yaw), rz=-Math.cos(S.yaw);

        if(S.inCar && S.car){
          var thr=S.fy, st2=S.fx;
          var acc = thr>0.12 ? 9.0 : (thr<-0.12 ? -13.0 : 0);
          S.speed = cl(S.speed + acc*dt, -7.0, 24.0);
          if(Math.abs(thr)<=0.12) S.speed *= Math.max(0, 1 - 1.7*dt);
          var turn = st2 * 1.7 * dt * (S.speed>=0?1:-1) * Math.min(1, Math.abs(S.speed)/4);
          S.carYaw += turn;
          var cfx=Math.cos(S.carYaw), cfz=Math.sin(S.carYaw);
          S.cx = cl(S.cx + cfx*S.speed*dt, -28, 28);
          S.cz = cl(S.cz + cfz*S.speed*dt, -104, -90);
          setRot(M,S.car,S.carYaw);
          setNode(M,S.car,S.cx,3.39,S.cz);
          var dcar=7.0;
          var cex=S.cx - cfx*dcar, cez=S.cz - cfz*dcar;
          setCam(M, cex, 3.39+2.6, cez, S.cx + cfx*3, 3.39+1.0, S.cz + cfz*3);
          S.camDist=dcar;
          return;
        }
        var sp=2.6;
        S.px = cl(S.px + (fx*S.fy+rx*S.fx)*sp*dt,-28,28);
        S.pz = cl(S.pz + (fz*S.fy+rz*S.fx)*sp*dt,-104,-90);
        var y=3.39;
        if(S.jump>0){ S.jump-=dt; var t=1-(S.jump/0.7); y=3.39+1.2*4*t*(1-t); }
        setRot(M,S.node,S.yaw);
        setNode(M,S.node,S.px,y,S.pz);
        camFollow(M,S.px,3.39+1.2,S.pz,cp,sp2,fx,fz,dt);
      }

      function camFollow(M,px,py,pz,cp,sp2,fx,fz,dt){
        var pvx=px, pvy=3.39+CAM_H, pvz=pz;
        var want=DESIRED, hit=want;
        var ex0=pvx - fx*cp*want, ey0=pvy - sp2*want, ez0=pvz - fz*cp*want;
        for(var k=1;k<=10;k++){
          var t=k/10;
          var sx=pvx+(ex0-pvx)*t, sy=pvy+(ey0-pvy)*t, sz=pvz+(ez0-pvz)*t;
          if(sy>4.55 && probe(M,sx,sy,sz)>=2){ hit=Math.max(MIN_DIST,want*t-0.6); break; }
        }
        var target=cl(hit,MIN_DIST,want);
        S.camDist = S.camDist + (target-S.camDist)*Math.min(1,dt*PUSH);
        var d=S.camDist;
        var ex=pvx - fx*cp*d, ey=pvy - sp2*d, ez=pvz - fz*cp*d;
        setCam(M,ex,ey,ez, pvx, 3.39+1.2, pvz);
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
        if(!WANTS_PLAY){ clearInterval(iv); return; }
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

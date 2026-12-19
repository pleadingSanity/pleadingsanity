(function(){
  var manifestEl=document.getElementById('ps-ai-family-manifest');
  var manifest=null;
  try{manifest=JSON.parse(manifestEl.textContent);}catch(e){}
  var list=document.getElementById('family-list');
  if(manifest&&list){
    manifest.family.forEach(function(m){
      var li=document.createElement('li');
      li.textContent=m.name+' — '+m.lane+' ('+m.status+')';
      list.appendChild(li);
    });
  }
  var btn=document.getElementById('copy-manifest');
  var status=document.getElementById('copy-status');
  if(btn&&manifest){
    btn.addEventListener('click',function(){
      var text=JSON.stringify(manifest,null,2);
      function done(ok){status.textContent=ok?'Manifest copied.':'Copy failed — select and copy manually.';}
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(function(){done(true);},function(){fallback();});
      }else{fallback();}
      function fallback(){
        var ta=document.createElement('textarea');
        ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';
        document.body.appendChild(ta);ta.select();
        var ok=false;try{ok=document.execCommand('copy');}catch(e){}
        document.body.removeChild(ta);done(ok);
      }
    });
  }
  // Private content: server-side only. Shell stays locked without auth.
  fetch('/api/ai-hub',{credentials:'same-origin',headers:{'Accept':'application/json'}})
    .then(function(r){if(!r.ok)throw new Error('locked');return r.json();})
    .then(function(data){
      var s=document.getElementById('hub-status');
      var c=document.getElementById('hub-content');
      if(s&&c&&data&&data.unlocked){s.textContent='Unlocked for verified family role.';c.hidden=false;c.textContent=data.summary||'';}
    })
    .catch(function(){/* locked is the safe default */});
})();

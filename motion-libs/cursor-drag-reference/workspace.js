(() => {
  'use strict';
  const $ = id=>document.getElementById(id);
  const root='cursor-reference.';
  const presetsKey=root+'presets.v2';
  const draftKey=page=>root+page+'.v2';
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  // V1 stored fragments by group. Compose equally named fragments without
  // writing back to those keys (the older player still uses its Wiggle store).
  function legacyPresets(defaults) {
    const rows=new Map();
    function entry(name) {
      if(!rows.has(name)) rows.set(name,{settings:{},actions:{}});
      return rows.get(name);
    }
    function motion(name,id,options) {
      if(!id||!options)return;
      const row=entry(name);
      row.clip=id;
      row.actions[id]=options;
    }
    for(const key of [...Object.keys(defaults),'motion']){
      const list=read(root+key+'.v1');
      if(!Array.isArray(list))continue;
      for(const item of list){
        if(!item?.name || !item.value)continue;
        const v=item.value, state=entry(item.name);
        if(key==='motion') {motion(item.name,v.id,v.options);continue;}
        if(key==='badge'){
          if(/[\p{Script=Han}]/u.test(v.label)){
            v.font=v.zhFont??v.font;
            v.fontSize=v.zhSize??v.fontSize;
            v.weight=v.zhWeight??v.weight;
          }
          v.autoLayout=!['padX','padY','width','height','autoWidth','minWidth','lineHeight']
            .some(k=>v[k]!=null && v[k]!==defaults.badge[k]);
        }
        state.settings[key]=v;
      }
    }
    const list=read('cursor-motion-library.presets.v1');
    if(Array.isArray(list)) for(const row of list) if(row?.action==='wiggle')motion(row.name,'wiggle',row.options);
    for(const {settings} of rows.values()){
      const thought=settings.thinking;
      if(thought?.wordFont){
        settings.thinkingText={...settings.badge,font:thought.wordFont,fontSize:thought.wordSize,weight:thought.wordWeight};
      }
    }
    return [...rows].map(([name,value])=>({name,value}));
  }

  window.createCursorWorkspace=(editor,adapter)=>{
    const { page }=adapter;
    const key=draftKey(page);
    const inspector=$('inspector');
    const sections=[...inspector.querySelectorAll(':scope > details')];
    const bar=document.createElement('div');
    bar.className='workspace-presets';
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','整体预设');
    bar.innerHTML=`
      <select id="workspace-list" aria-label="整体预设"></select>
      <button id="workspace-load">加载</button>
      <button id="workspace-overwrite">覆盖</button>
      <button id="workspace-delete">删除</button>
      <input id="workspace-name" type="text" maxlength="48" aria-label="整体预设名称" placeholder="整体预设名称">
      <button id="workspace-save">保存新预设</button>
      <button id="workspace-rename">重命名</button>
      <small role="status" id="workspace-status"></small>`;
    document.querySelector('.workbench header').append(bar);
    const list=$('workspace-list'), name=$('workspace-name'), status=$('workspace-status');
    function write(key,value){
      try {localStorage.setItem(key,JSON.stringify(value));return true;}
      catch { status.textContent='无法写入浏览器存储';return false; }
    }
    function presets(){
      const saved=read(presetsKey);
      return Array.isArray(saved) ? saved : legacyPresets(editor.defaults);
    }
    function selection(){
      name.value=list.value;
      for(const id of ['load','overwrite','delete','rename']) $('workspace-'+id).disabled=!list.value;
    }
    function refresh(selected=''){
      list.replaceChildren(new Option('整体预设',''));
      for(const row of presets())list.add(new Option(row.name,row.name));
      list.value=selected;
      selection();
    }
    list.onchange=selection;
    refresh();
    window.addEventListener('storage',e=>{if(e.key===presetsKey)refresh(list.value);});

    let restoring=false;
    // A loaded snapshot owns its hidden groups too. Re-saving from Typing
    // must not silently substitute another tab's motion tracks (and vice versa).
    let imported=false, motion={};
    function snapshot(){
      return {
        settings:editor.settings, imported, ...(adapter.read?.()??motion),
        panels:Object.fromEntries(sections.map(s=>[s.id,s.open])),
        collapsed:$('toggle-directory').getAttribute('aria-expanded')==='false',
        loop:$('loop').checked,
      };
    }
    function autosave(){
      if(!restoring)write(key,snapshot());
    }
    function restore(state,fromPreset=false){
      restoring=true;
      try {
        imported=fromPreset||!!state.imported;
        if(page==='typing'){
          const {clip,actions,rate,subject}=state;
          motion={clip,actions,rate,subject};
        }
        editor.restore(state.settings);
        for(const section of sections){
          const open=state.panels?.[section.id];
          if(typeof open==='boolean')section.open=open;
        }
        if(typeof state.collapsed==='boolean')editor.nav.collapse(state.collapsed);
        $('loop').checked=!!state.loop;
        adapter.load(state);
      } finally {restoring=false;}
    }
    function fullPreset(){
      const state=snapshot();
      if(imported)return state;
      const other=read(draftKey(page==='main'?'typing':'main'));
      // Only the main player owns motion tracks. Only Typing owns its
      // text and glow. Keep those fields even when saving from the other page.
      if(other?.settings){
        if(page==='main'){
          state.settings={...state.settings,typing:other.settings.typing,glow:other.settings.glow};
        } else {
          for(const k of ['clip','actions','rate','subject'])state[k]=other[k];
          state.settings={...state.settings,selection:other.settings.selection,grab:other.settings.grab};
        }
      }
      return state;
    }
    for(const op of ['save','load','rename','overwrite','delete']){
      $('workspace-'+op).onclick=()=>{
        const rows=presets(), title=name.value.trim();
        const row=rows.find(item=>item.name===list.value);
        if(op!=='save'&&!row)return;
        if(op==='load'){
          restore(row.value,true);
          status.textContent='已加载';
          autosave();
          return;
        }
        if(op==='rename'||op==='save'){
          if(!title){name.focus();status.textContent='请输入名称';return;}
          if(rows.some(item=>item.name===title)){status.textContent='名称已存在，请换名或选择覆盖';return;}
        }
        let selected=title;
        if(op==='save')rows.push({name:title,value:fullPreset()});
        if(op==='rename')row.name=title;
        if(op==='overwrite'||op==='delete'){
          const verb=op==='delete'?'删除':'覆盖';
          if(!confirm('确定'+verb+'整体预设「'+row.name+'」？'))return;
          if(op==='delete'){rows.splice(rows.indexOf(row),1);selected='';}
          else {row.value=fullPreset();selected=row.name;}
        }
        if(write(presetsKey,rows)){
          refresh(selected);
          status.textContent={save:'已保存',rename:'已重命名',overwrite:'已覆盖',delete:'已删除'}[op];
        }
      };
    }
    const draft=read(key);
    const legacy={};
    if(page==='typing'&&!draft)for(const group of ['thinking','glow','glass'])
      legacy[group]=read('cursor-typing.'+(group==='thinking'?'pop':group)+'.v1');
    restore(draft??{settings:legacy});
    $('reset-all').addEventListener('click',()=>{
      imported=false;
      motion={};
      autosave();
    });
    inspector.addEventListener('toggle',autosave,true);
    $('toggle-directory').addEventListener('click',autosave);
    $('loop').addEventListener('change',autosave);
    autosave();
    return autosave;
  };
})();

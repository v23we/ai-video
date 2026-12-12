(() => {
  const $ = id => document.getElementById(id);
  window.createReferenceBench = (update, motion) => {
    const editor = createCursorInspector(update);
    const settings = editor.settings;
    const target = $('subject');
    const box = CursorSelection.createSelectionBox(target,{ auto:false,visible:false });
    const objectType = $('object-type');
    const choose = $('choose-image');
    const file = $('image-file');
    const image = $('art-image');
    let imageUrl, active;
    function content() {
      const selected = objectType.value;
      const id = selected === 'art-image' && !imageUrl ? 'art' : selected;
      for (const item of target.children) item.setAttribute('display',item.id===id ? 'inline' : 'none');
      choose.hidden = !active || selected!=='art-image';
      update('subject');
    }
    objectType.onchange=()=>{
      content();
      if (objectType.value==='art-image' && !imageUrl) file.click();
    };
    choose.onclick=()=>file.click();
    file.onchange=()=>{
      const source=file.files[0];
      file.value='';
      if(!source) return;
      const url=URL.createObjectURL(source);
      const img=new Image();
      img.onload=()=>{
        if (imageUrl) URL.revokeObjectURL(imageUrl);
        imageUrl=url;
        const ratio=Math.min(360/img.naturalWidth,260/img.naturalHeight);
        const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
        for(const [k,v] of Object.entries({href:url,x:-.73*w,y:-.7*h,width:w,height:h})) image.setAttribute(k,v);
        content();
      };
      img.onerror=()=>{URL.revokeObjectURL(url); choose.textContent='重选图片';};
      img.src=url;
    };
    const clearMotion=editor.presetBar($('motion-panel'),'motion',motion.read,motion.load,motion.reset);
    function render(pose,template,local) {
      active=Boolean(pose.object);
      objectType.hidden=!active;
      choose.hidden=!active || objectType.value!=='art-image';
      target.setAttribute('visibility',active?'visible':'hidden');
      const {cursor,selection}=settings;
      if (active) {
        const {x,y,angle,scale,selection:progress}=pose.object;
        target.setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
        box.update({...selection,color:cursor.color,progress});
      } else box.hide();
      if (!template) return {...pose,color:cursor.color,cursorShadow:settings.cursorShadow,label:settings.badge.visible?settings.badge.label:""};
      const state = editor.styleState(pose,t=>template.at(t)[0],local);
      if ($('clip').value==='thinking-pop') state.badgeStyle={...state.badgeStyle,visible:false};
      if ($('clip').value==='thinking-glass') state.badgeStyle={...state.badgeStyle,visible:true};
      return state;
    }
    return { ...editor, clearMotion, render };
  };
})();

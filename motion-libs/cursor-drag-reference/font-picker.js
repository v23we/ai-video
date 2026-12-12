(() => {
  const weights = [100,200,300,400,500,600,700,800,900];
  const names = ['Thin','Extra Light','Light','Regular','Medium','Semi Bold','Bold','Extra Bold','Black'];
  const common = new Map([
    ['Microsoft YaHei',[300,400,700]],['PingFang SC',weights.slice(0,6)],
    ['SimHei',[400]],['SimSun',[400]],['KaiTi',[400]],['FangSong',[400]],
    ['Noto Sans SC',weights],['Source Han Sans SC',[100,300,350,400,500,700,900]],
    ['Inter',weights],['Arial',[400,700]],['Georgia',[400,700]],['Times New Roman',[400,700]],
    ['Segoe UI',[300,350,400,600,700,900]],['Consolas',[400,700]],['Verdana',[400,700]],
    ['system-ui',weights],['serif',weights],['sans-serif',weights],['monospace',weights]
  ]);
  const key='cursor-reference.recent-fonts.v1';
  let recent=[], installed, dialog;
  try {recent=JSON.parse(localStorage.getItem(key)).filter(f=>typeof f==='string').slice(0,6);} catch {}
  function styleWeight(face){
    const s=(face.style+' '+face.postscriptName).toLowerCase().replace(/[\s_-]/g,'');
    const patterns=[/thin|hairline|极细/,/extralight|ultralight|特细/,/light|细体/,/semibold|demibold|半粗/,/extrabold|ultrabold|特粗/,/black|heavy|超粗/,/bold|粗体/,/medium|中等/];
    return [100,200,300,600,800,900,700,500][patterns.findIndex(p=>p.test(s))]??400;
  }
  function catalog(faces){
    const map=new Map();
    for(const face of faces){
      const family=face.family.trim();
      if(!family||family.startsWith('@'))continue;
      if(!map.has(family))map.set(family,new Set());
      map.get(family).add(styleWeight(face));
    }
    return map;
  }
  function options(font){
    const local=installed?.get(font);
    return local?[...local].sort((a,b)=>a-b):common.get(font)??weights;
  }
  function el(tag,text){
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(tag==='button')node.type='button';
    return node;
  }
  function open(title,prop,current,apply){
    if(!dialog){
      dialog=el('dialog');dialog.className='font-menu';
      dialog.onkeydown=e=>e.stopPropagation();
      document.body.append(dialog);
    }
    const heading=el('header'), close=el('button','关闭'), reset=el('button','恢复默认');
    heading.append(el('strong',title),reset,close);
    dialog.setAttribute('aria-label',title);
    const search=el('input'), load=el('button','读取本机字体'), manual=el('button','使用输入的字体名');
    search.type='search'; search.placeholder='搜索字体或输入字体名称'; search.maxLength=180;
    search.setAttribute('aria-label',search.placeholder);
    const status=el('small'), list=el('div'), footer=el('footer');
    status.setAttribute('role','status');
    list.className='font-results';
    footer.append(load,manual);
    dialog.replaceChildren(heading,search,status,list,footer);
    close.onclick=()=>dialog.close();
    reset.onclick=()=>{apply(null);dialog.close();};
    function choose(font){
      if(!font)return;
      recent=[font,...recent.filter(f=>f!==font)].slice(0,6);
      try{localStorage.setItem(key,JSON.stringify(recent));}catch{}
      apply(font);dialog.close();
    }
    manual.onclick=()=>choose(search.value.trim());
    let first, sorted;
    function render(){
      const q=search.value.trim().toLowerCase();
      manual.disabled=!q;
      list.replaceChildren();list.scrollTop=0;first=null;
      const shown=new Set();
      function section(label,items){
        const matches=items.filter(f=>!shown.has(f)&&f.toLowerCase().includes(q));
        if(!matches.length)return;
        list.append(el('h4',label));
        for(const font of matches){
          shown.add(font);
          const row=el('button'),family=el('span',font);
          first??=row;
          row.style.fontFamily=font;
          row.title=font;
          row.setAttribute('aria-pressed',String(font===current));
          row.append(family,el('span',prop==='zhFont'?'你好 字体 Aa':prop==='wordFont'?'Thinking':'Aa Bb 123'));
          row.onclick=()=>choose(font);
          list.append(row);
        }
      }
      section('最近使用',recent);
      if(installed)section('本机字体',sorted??=Array.from(installed.keys()).sort(new Intl.Collator('zh-CN').compare));
      section('常用字体 · 需本机安装或由系统替代',[...common.keys()]);
      if(!first)list.append(el('small','没有匹配项，可直接使用输入的名称。'));
    }
    search.oninput=render;
    search.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='ArrowDown'){e.preventDefault();first?.focus();}
      if(e.key==='Enter'){e.preventDefault();if(first)first.click();else manual.click();}
    };
    const supported=typeof window.queryLocalFonts==='function';
    load.hidden=!supported;
    status.textContent=installed?'已读取 '+installed.size+' 个字体家族':supported?'授权后可浏览已安装字体。':'浏览器无法读取本机字体，可搜索常用字体或手动输入。';
    load.onclick=async()=>{
      load.disabled=true;
      try{
        const result=catalog(await window.queryLocalFonts());
        if(!result.size)throw Error();
        installed=result;sorted=null;
        status.textContent='已读取 '+result.size+' 个字体家族';
        render();
      }catch{status.textContent='未读取到本机字体，可使用常用字体或手动输入。';}
      finally{load.disabled=false;}
    };
    render();dialog.showModal();search.focus();
  }
  window.bindFontPicker=(inputs,model,baseline,changed,prop,weight,title)=>{
    const field=inputs[prop], select=inputs[weight];
    field.readOnly=true;field.className='font-trigger';
    field.setAttribute('aria-haspopup','dialog');
    field.onclick=()=>open(title,prop,model[prop],font=>{
      const defaults=baseline();
      model[prop]=font??defaults[prop];
      model[weight]=font?options(font).reduce((a,b)=>Math.abs(b-model[weight])<Math.abs(a-model[weight])?b:a):defaults[weight];
      changed();
    });
    field.onkeydown=e=>{
      if(['Enter',' ','ArrowDown'].includes(e.key)){e.preventDefault();field.click();}
    };
    let last;
    select.measure=()=>{
      const font=model[prop], current=model[weight];
      const signature=JSON.stringify([font,current,options(font)]);
      if(signature===last){select.title=select.dataset.tip;return;}
      last=signature;
      field.style.fontFamily=font;
      select.dataset.tip=select.title='当前字重 '+current+' · '+(installed?.has(font)?'本机样式':'常用字重')+' '+options(font).join(' / ')+' · 默认 '+baseline()[weight];
      const values=[...new Set([...options(font),current])].sort((a,b)=>a-b);
      select.replaceChildren(...values.map(w=>new Option(w+' '+(names[weights.indexOf(w)]??''),w)));
      select.value=current;
    };
  };
})();

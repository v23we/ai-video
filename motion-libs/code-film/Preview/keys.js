import { curves, keyAt, putKey } from '../Camera/keys.js';
import { fields } from '../Tune/index.js';
const $=id=>document.getElementById(id);

export function keyEditor({editor,inputs,read,redraw,edits}){
  let block,frame,previous,next,held;
  const buttons={};
  for(const [name,[label]] of Object.entries(curves))$('curve').add(new Option(label,name));
  function setKey(values){
    editor.changeCamera(b=>putKey(b,frame,values,$('curve').value));
  }
  function remove(field){
    editor.changeCamera(b=>{
      const key=keyAt(b,frame);
      if(field)delete key.values[field];
      if(!field||!Object.keys(key.values).length)b.keys.splice(b.keys.indexOf(key),1);
    });
  }
  for(const [name,[title]] of Object.entries(fields)){
    const button=buttons[name]=document.createElement('button');
    button.type='button';button.className='fieldKey';
    button.title='记录或更新「'+title+'」，Alt + 点击删除该项关键帧';
    button.onclick=e=>{
      e.preventDefault();
      if(e.altKey){
        if(keyAt(block,frame)?.values[name]!==undefined)remove(name);
        return;
      }
      setKey({[name]:read()[name]});
    };
    const label=inputs[name].closest('label');
    label.insertBefore(button,label.querySelector('.scrub-field'));
    let changing=false;
    function start(){if(!changing&&block){editor.checkpoint();changing=true;}}
    inputs[name].addEventListener('beforeinput',start);
    inputs[name].addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))start();},true);
    inputs[name].addEventListener('blur',()=>changing=false);
    const grip=label.querySelector('.duration-grip');
    grip.addEventListener('pointerdown',start);
    grip.addEventListener('lostpointercapture',()=>changing=false);
  }
  $('holdAfter').onchange=()=>{
    const target=block??held;
    if(!target)return;
    editor.changeCamera(b=>{b.holdAfter=$('holdAfter').checked;},target);
  };
  $('addKey').onclick=()=>setKey(read());
  $('deleteKey').onclick=()=>remove();
  $('prevKey').onclick=()=>editor.seek(block.start+previous.at);
  $('nextKey').onclick=()=>editor.seek(block.start+next.at);
  $('curve').onchange=()=>{
    const key=keyAt(block,frame)??previous;
    if(key)editor.changeCamera(()=>{key.curve=$('curve').value;});
  };
  function update(name,value){
    const keyed=block.keys?.some(k=>name in k.values);
    if(keyed)putKey(block,frame,{[name]:value},$('curve').value);
    else (edits[block.id]??={})[name]=value;
    redraw();
  }
  function sync(b,f,sub){
    block=b;frame=f;
    const prior=!sub&&!b&&edits.$tracks.camera.findLast(item=>item.end<=f);
    held=prior?.keys?.length?prior:null;
    $('holdAfter').parentElement.hidden=sub;
    $('holdAfter').disabled=!block&&!held;
    $('holdAfter').checked=(block??held)?.holdAfter!==false;
    $('keyHint').textContent=held?($('holdAfter').checked?'延续上一块的关键帧 · 取消勾选恢复原运镜':'使用原运镜 · 勾选可延续上一块的关键帧'):block?'点击菱形记录或更新，Alt + 点击删除单项':'点击菱形或打关键帧，自动创建相机块';
    const key=keyAt(b,f);
    previous=b?.keys?.findLast(k=>k.at<f-b.start);
    next=b?.keys?.find(k=>k.at>f-b.start);
    $('prevKey').disabled=!previous;
    $('nextKey').disabled=!next;
    $('deleteKey').disabled=!key;
    $('addKey').textContent=key?'◆ 记录全部':'◇ 打关键帧';
    $('addKey').classList.toggle('on',!!key);
    if(key||previous)$('curve').value=(key??previous).curve;
    const values=read();
    for(const [name,button] of Object.entries(buttons)){
      if(document.activeElement!==inputs[name])inputs[name].value=+values[name].toFixed(4);
      const active=key&&name in key.values;
      button.textContent=active?'◆':'◇';
      button.classList.toggle('on',!!active);
      button.classList.toggle('animated',!!b?.keys?.some(k=>name in k.values));
    }
  }
  return {sync,update};
}

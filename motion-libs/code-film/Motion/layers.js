import { composition as c } from '../Composition/settings.js';
import { activeBlock } from '../Timeline/blocks.js';
import { pointer } from '../Characters/index.js';

export function layerMotion(timeline,edits){
  let cached,action;
  function wiggleAt(frame){
    const b=activeBlock(edits,'secondary',frame);
    if(!b)return;
    const w=edits.$wiggles[b.id],duration=(b.end-b.start)/c.fps;
    const key=[duration,w.amplitude,w.frequency,w.tilt].join();
    if(key!==cached){
      action=CursorDragReference.createAction('wiggle',{duration,from:[0,0],size:pointer.size,wiggle:w});
      cached=key;
    }
    return {target:w.target,pose:action.at((frame-b.start)/c.fps)[0]};
  }
  return (state,t,frame,objects)=>{
    const wiggle=wiggleAt(frame);
    for(const [id,pose] of state){
      const edit=edits.$assets?.[id];
      const transform=edit?.transform;
      const delay=edit?.badge?.delay;
      const w=wiggle?.target===id?wiggle.pose:null;
      const held=pose.grip>0&&pose.owner;
      const driver=held&&edits.$assets?.[pose.owner]?.transform;
      const sway=held&&wiggle?.target===pose.owner?wiggle.pose:null;
      if(!transform&&!w&&!driver&&!sway&&!(delay>=0))continue;
      const dx=(transform?.dx??0)+(w?.x??0);
      const dy=(transform?.dy??0)+(w?.y??0);
      if(pose.badge){
        const follow=delay>=0?timeline.stateAt(Math.max(0,t-delay/1000)).get(id):null;
        const unit=pose.size/100;
        pose.badge={...pose.badge,
          x:(follow?follow.x+34*unit:pose.badge.x)+(transform?.dx??0)+(w?w.badge.x-34*pointer.size/100:0),
          y:(follow?follow.y+25*unit:pose.badge.y)+(transform?.dy??0)+(w?w.badge.y-25*pointer.size/100:0)};
        pose.badgeAngle=(follow?.angle??pose.badgeAngle??pose.angle)+(w?.badgeAngle??0);
      }
      const base=objects.get(id)?.pose;
      pose.x=(pose.x??base?.x??0)+dx+((driver?.dx??0)+(sway?.x??0))*(pose.grip??0);
      pose.y=(pose.y??base?.y??0)+dy+((driver?.dy??0)+(sway?.y??0))*(pose.grip??0);
      pose.angle=(pose.angle??base?.angle??0)+(transform?.angle??0)+(w?.angle??0);
      pose.scale=(pose.scale??base?.scale??1)*(transform?.scale??1);
      pose.opacity=(pose.opacity??base?.opacity??1)*(transform?.opacity??1);
    }
    return state;
  };
}

import * as ui from '../Components/interface.js';
import { logo, words } from '../Components/brand.js';
import { layout as L } from '../Tune/astra.js';
import { characters, cast, pointer } from '../Characters/index.js';

const cargo = Object.fromEntries(['bar','title','hint','plus','high','mic','send'].map(id=>[
  id,{pose:{x:-2500,y:-2500},mount:id==='send'?ui.button:ui[id]}
]));
const titleWidth=(L.titleSize-1.4)*7;
Object.assign(cargo.title,{
  color:cast.orange.color,selection:pointer.selection,
  bounds:{x:-titleWidth/2,y:-L.titleSize/2,width:titleWidth,height:L.titleSize}
});
cargo.send.bounds={x:-L.radius,y:-L.radius,width:2*L.radius,height:2*L.radius};
const [x,y]=L.send;
export const scenes={astra:{objects:{
  ...cargo,
  entry:{pose:{x:L.textLeft,y:L.bar[1]},mount:ui.entry},
  logo:{pose:{x,y,opacity:0},mount:logo},
  words:{pose:{x,y},mount:words},
  ...Object.fromEntries(Object.keys(characters).map(character=>[character,{character}])),
}}};

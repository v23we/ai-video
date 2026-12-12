import * as ui from '../Components/interface.js';
import { logo, words } from '../Components/brand.js';
import { layout as L } from '../Tune/astra.js';
import { characters } from '../Characters/index.js';

const cargo = Object.fromEntries(['bar','title','hint','plus','high','mic','send'].map(id=>[
  id,{pose:{x:-2500,y:-2500},mount:id==='send'?ui.button:ui[id]}
]));
const [x,y]=L.send;
export const scenes={astra:{objects:{
  ...cargo,
  entry:{pose:{x:L.textLeft,y:L.bar[1]},mount:ui.entry},
  logo:{pose:{x,y,opacity:0},mount:logo},
  words:{pose:{x,y},mount:words},
  ...Object.fromEntries(Object.keys(characters).map(character=>[character,{character}])),
}}};

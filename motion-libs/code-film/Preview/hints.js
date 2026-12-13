const hints={
  shot:'跳转到主事件的第一帧。',length:'拉长会减慢该事件，缩短会加速，后续主事件同步顺移。',
  wiggleTarget:'选择当前摇曳块影响的素材。',amplitude:'设置摇曳时上下浮动的最大距离。',frequency:'每秒完成的摇曳次数。',tilt:'摇曳时向两侧倾斜的最大角度。',
  'lens-focusX':'焦点距画面左侧的像素数。焦平面水平时，左右移动焦点不改变清晰带。',
  'lens-focusY':'焦点距画面顶部的像素数。可开启显示焦平面后拖动圆点。',
  'lens-angle':'绕焦点旋转清晰带。0° 为水平，90° 为垂直，正值顺时针。',
  'lens-width':'焦点两侧完全清晰的总宽度。调小可模拟浅景深。',
  'lens-radius':'远离焦平面时的最大光圈模糊半径。0 表示关闭模糊。',
  'lens-falloff':'从清晰区边缘到最大模糊的距离。越长，过渡越柔和。',
  lensCurve:'控制焦外模糊随距离增加的速度。缓入让清晰区边缘更柔和，缓出让边缘更快失焦。',
  cameraTrack:'主相机设置基础取景，次相机仅在自己的块内叠加偏移和倍率。',
  holdAfter:'延续主相机已打点的参数，直到下个主相机块。次相机不延续。',
  curve:'控制关键帧到下一关键帧的速度变化。保持会在下一个关键帧直接切换。',
  x:'镜头中心的水平坐标。增大时镜头向右移。',y:'镜头中心的垂直坐标。增大时镜头向下移。',
  zoom:'放大画面并缩小可见范围。',rx:'绕水平轴俯仰，改变上下透视。',ry:'绕垂直轴偏转，改变左右透视。',rz:'绕镜头中心旋转画面。',fov:'设置镜头视角，主要影响倾斜取景时的透视。',shutter:'每帧的曝光时长。增大会增强运动模糊。',
  baseInk:'仅改变 Thinking 的常态文字颜色，扫光高光仍为白色。',
  color:'修改指针主色和跟随主色的组件。',size:'调整指针及姓名框的整体尺寸。',kind:'跟随原动作或固定显示为箭头、张手或握拳。',label:'显示在指针旁边的文字。',visible:'控制该组件是否可见。',offsetX:'相对指针的位置，正值向右。',offsetY:'相对指针的位置，正值向下。',avoid:'自动避让指针尾部，防止文字框遮挡指针。',gap:'设置组件与目标之间的最小留白。',delay:'姓名框落后指针的毫秒数。-1 使用模板延迟。',scale:'按比例放大或缩小，1 为原始大小。',fontSize:'设置姓名框文字的像素大小。',weight:'设置字重，数值越大笔画越粗。',spacing:'调整相邻字符之间的间距。',textColor:'修改姓名框文字颜色。',followColor:'让背景跟随指针颜色。关闭后可单独设置背景色。',background:'关闭跟随主色后生效。',opacity:'0 为完全透明，1 为完全不透明。',paddingRatio:'同步调整文字四周的留白。',separateCorners:'分别设置四个圆角。关闭后使用统一半径。',radius:'关闭独立圆角后，控制全部圆角的半径。',strokeWidth:'调整边框的线条粗细。',tintStroke:'按底色自动生成较深的描边颜色。',stroke:'关闭描边随背景后选择轮廓颜色。',
  shadowEnabled:'开启或关闭投影。',shadow:'设置投影的颜色。',shadowOpacity:'数值越大，投影越深。',shadowBlur:'数值越大，投影边缘越柔和。',shadowX:'投影向左右偏移的距离。',shadowY:'投影向上下偏移的距离。',
  'hand-size':'调整抓取手势的相对尺寸。','hand-stroke':'调整手掌外轮廓的粗细。',dx:'在原动画位置上水平移动素材。',dy:'在原动画位置上垂直移动素材。',angle:'在原动画角度上叠加旋转。',handleSize:'设置选中框四角控制点的直径。',handleColor:'设置四角控制点的填充色。','glow-radius':'设置打字光标光晕的扩散距离。',inner:'调节光标中心附近的亮度。',outer:'调节光标外围光晕的亮度。'
};
const secondary={x:'相对主相机向右偏移的距离。',y:'相对主相机向下偏移的距离。',zoom:'乘以主相机的缩放倍率。1 保持主相机景别。',fov:'叠加到主相机视角的角度。',shutter:'在主相机快门值上增加或减少曝光时长。'};
export function tips(root,sub=false){
  for(const el of root.querySelectorAll('input,select')){
    const key=el.name||el.id;
    const label=el.closest('label')??el.labels?.[0];
    const tip=(sub&&secondary[key])||hints[key]||hints[key.split('-').at(-1)]||'开启独立圆角后调节该角的半径。';
    el.title=tip;
    if(label)label.title=tip;
  }
}

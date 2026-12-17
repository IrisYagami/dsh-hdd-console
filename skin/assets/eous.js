/* ============================================================================
   伊埃斯 Eous · 分层 SVG 桌宠（移植自 HDD.html 原型第 269028 字节处起的
   <svg class="eous"> 与对应 .eous 样式、宠物脚本，保留原型全部造型与动态）
   ----------------------------------------------------------------------------
   普通浏览器脚本（非 ES module、非 React），挂到 window.EOUS。

   var pet = window.EOUS.create({ size: 1, state: 'idle', bounds: function(){
     return { left: 0, top: 0, width: innerWidth, height: innerHeight };
   }});
   document.body.appendChild(pet.el);
   pet.setState('thinking');
   pet.setEye('star');
   pet.lookAt(e.clientX, e.clientY);
   pet.setTurn(34);
   pet.walk(1);  pet.walk(0);
   pet.destroy();

   ----------------------------------------------------------------------------
   API：create(opts) -> { el, setState, setEye, lookAt, setTurn, walk, destroy }
   opts.size      缩放倍数（默认 1；基准宽 96px，高按 130:182 自适应）
   opts.width     直接给 px 宽（优先于 size）
   opts.size/width 之外的常用项：state / eye / turn / bounds / reducedMotion
   bounds         返回 {left,top,width,height} 的函数（默认整个窗口），
                  溜达时只在里面走，不会跑出边界
   reducedMotion  true 强制静止（保留静态表情）；不传则跟随系统设置

   状态：idle / thinking / waiting / done / interrupted / dragging / sleep / back
        （另接受 reading：眼睛往下看，对应“读结果时眼睛往下看”）
   表情名沿用原型 EOUS_EYES 的键：open blink happy wink closed smile sad angry
   nervous dizzy heart star question surprise sleepy cross dots focus lookDown
   sparkle money，加原型内置的 flat / lying；头顶符号：zz sweat exclaim
   question dots heart note anger。

   —— 造型来源 ——
   SVG、.eous 样式、耳朵物理与表情状态机全部取自原型，不重画。
   【原型缺项补全】标记处是本移植相对原型的改动：
     1. 眼睛默认体型改为竖椭圆环（官方睁眼是竖椭圆，原型是正圆）；
     2. 补全 21 种眼型与 8 种头顶符号的内联兜底（原型依赖外部 eous-eyes.js，
        这里整份内联，仍优先使用宿主已加载的 window.EOUS_EYES / EOous_EXTRAS）；
     3. 空闲发呆时停掉 rAF，改由 CSS 呼吸兜底（原型常驻帧循环）；
     4. 走路边界从宿主的 mainEl 改成 opts.bounds，并用 el.style.translate 移动，
        不依赖宿主的定位方式；
     5. reduced-motion 下不再强行画成睁眼，保留当前静态表情。
   ========================================================================== */
(function (global, doc) {
  'use strict';

  /* ------------------------------------------------------------------ 样式 */
  var STYLE = `.eous{width:100%;height:100%;overflow:visible;--line:var(--eous-ink,#1f1d1c)}
.eous .petShadow{fill:#00000059}
.eous path,.eous rect,.eous ellipse{stroke-linejoin:round}
.eous .leg{fill:url(#gLeg);stroke:var(--line);stroke-width:1.1}
.eous .flipper{fill:#3a3a3b;stroke:var(--line);stroke-width:1.1}
.eous .jacket{fill:url(#gJacket);stroke:var(--line);stroke-width:1.3}.eous .jacketHem{fill:none;stroke:#1a1a1b;stroke-width:1;opacity:.8}
.eous .zip{stroke:#1a1a1b;stroke-width:2.6;stroke-linecap:round}.eous .zipTeeth{stroke:#8e8d8b;stroke-width:2;stroke-dasharray:2 2}
.eous .snap{fill:#151515;stroke:#555;stroke-width:.4}
.eous .patch{stroke:#e8e6e1;stroke-width:3.2;stroke-linecap:round}
.eous .limeBtn{fill:#d6f03a;stroke:#2a3a08;stroke-width:.8}
.eous .tagBox{fill:#f2f0ea}.eous .tagTiny{fill:#2b2b2b;font:900 1.9px/1 system-ui}.eous .tagStaff{fill:#f2f0ea;font:900 3.6px/1 system-ui}
.eous .earShell{fill:url(#gCream);stroke:var(--line);stroke-width:1.1}.eous .earShell.dark{fill:url(#gEarDark)}
.eous .earIn{fill:url(#gOrange);stroke:#8e3f12;stroke-width:.5}
.eous .screw circle{fill:#9d9b98;stroke:#2a2928;stroke-width:.7}.eous .screw path{stroke:#2a2928;stroke-width:1;stroke-linecap:round}
.eous .cross{stroke:#fffaf2;stroke-width:1.15;stroke-linecap:round}
.eous .hood{fill:url(#gCream);stroke:var(--line);stroke-width:1.3}
.eous .seam{fill:none;stroke:#7e766b;stroke-width:.9;stroke-linecap:round}
.eous .faceStitch{fill:none;stroke:#2b2826;stroke-width:.85;stroke-dasharray:3.2 2.2;stroke-linecap:butt}
.eous .face{fill:url(#gFace);stroke:var(--line);stroke-width:1}
.eous .faceGloss{fill:none;stroke:#ffffff14;stroke-width:3;stroke-linecap:round}
.eous .petEyes,.eous .petExtra{color:#d9f531;filter:drop-shadow(0 0 1.8px #c8f02acc)}
.eous .glyph{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.eous .petExtra{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.eous .scarf,.eous .scarfTail{fill:url(#gScarf);stroke:#7d3812;stroke-width:1}
.eous .knot{fill:#e0702e;stroke:#7d3812;stroke-width:1}
.eous .scarfShade{fill:#b9521c;opacity:.75}
.eous .scarfFold{fill:#b9521c;opacity:.92}
.eous .scarfNo{fill:#fbf8f2;font:italic 900 34px/1 "Arial Black",Arial,system-ui;letter-spacing:-2.6px}
.eous .scarfMini{fill:#fbf8f2;font:900 3.4px/1 system-ui}
.eous .petExtra{transform-box:view-box}
.eous .fx-float{animation:fxFloat 1.6s ease-in-out infinite}.eous .fx-drip{animation:fxDrip 1.2s ease-in infinite}
.eous .fx-pop{animation:fxPop .35s cubic-bezier(.3,1.8,.5,1)}.eous .fx-blink3>*{animation:fxBlink 1.2s infinite}
.eous .fx-blink3>*:nth-child(2){animation-delay:.2s}.eous .fx-blink3>*:nth-child(3){animation-delay:.4s}
@keyframes fxFloat{50%{translate:1px -3px}}@keyframes fxDrip{60%{translate:0 3px;opacity:1}100%{translate:0 5px;opacity:0}}
@keyframes fxPop{from{scale:.4;opacity:0}}@keyframes fxBlink{50%{opacity:.25}}
.eous.back .frontOnly,.eous:not(.back) .backOnly{display:none}
.eous .ears{transform-box:view-box;transform-origin:61px 0}
.eous.back .ears{transform:scaleX(-1)}
.eous.back .earIn,.eous.back .screw,.eous.back .cross{display:none}
.eous .backSeam{stroke:#1d1d1e;stroke-width:1;opacity:.55}
.eous .patch.small{stroke-width:2.4}
.eous .charm{stroke:#1a1a1b;stroke-width:1.1}
.eous .charmBall{fill:#d6f03a;stroke:#2a3a08;stroke-width:.9;filter:drop-shadow(0 0 1.4px #c8f02a)}
.eous .charmSwirl{fill:none;stroke:#46600c;stroke-width:.9;stroke-linecap:round}
.eous .hoodShadeBack{fill:#e2d6c2;opacity:.8}
.eous.turning{animation:eousTurn .34s ease-in-out}
@keyframes eousTurn{50%{transform:scaleX(.06)}}
.eous .plugPeg{fill:#5b5e63;stroke:#1d1e21;stroke-width:.8}
.eous .plugDisc{fill:#c9ef2c;stroke:#2c3a08;stroke-width:1;filter:drop-shadow(0 0 1.4px #c8f02a)}
.eous .plugRing{fill:none;stroke:#7fa312;stroke-width:1.4}.eous .plugCore{fill:#4d6a0c}.eous-host{position:relative;display:inline-block;line-height:0;vertical-align:bottom;filter:drop-shadow(0 3px 8px #00000066);--eous-eye:#d9f531;--eous-orange:#e0702e;--eous-cream:#fbf8f1;--eous-ink:#1f1d1c}
.eous-host .eous{display:block;width:100%;height:100%}
/* 发呆停帧后由 CSS 接管呼吸，图案仍在轻微起伏 */
.eous.parked .petRoot{animation:eousBreathe 4.8s ease-in-out infinite}
@keyframes eousBreathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.4px)}}
.eous .petEyes,.eous .petExtra{color:var(--eous-eye,#d9f531)}
.eous .knot{fill:var(--eous-orange,#e0702e)}
@media (prefers-reduced-motion: reduce){.eous .fx-float,.eous .fx-drip,.eous .fx-pop,.eous .fx-blink3>*,.eous.turning,.eous.parked .petRoot{animation:none!important}}
.eous.still .fx-float,.eous.still .fx-drip,.eous.still .fx-pop,.eous.still .fx-blink3>*,.eous.still.turning,.eous.still.parked .petRoot{animation:none!important}`;

  /* ------------------------------------------------------------------ SVG */
  var SVG = `<svg class="eous" viewBox="-4 -4 130 182" aria-hidden="true"><defs>
<linearGradient id="gCream" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9dfcd"/><stop offset=".3" stop-color="#fbf8f1"/><stop offset=".72" stop-color="#f6f0e4"/><stop offset="1" stop-color="#d9ccb6"/></linearGradient>
<linearGradient id="gLeg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d2c6"/><stop offset=".45" stop-color="#f8f5ee"/><stop offset="1" stop-color="#cfc6b8"/></linearGradient>
<linearGradient id="gEarDark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2e2d2c"/><stop offset=".5" stop-color="#4d4b49"/><stop offset="1" stop-color="#2a2928"/></linearGradient>
<linearGradient id="gOrange" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9661f"/><stop offset=".5" stop-color="#ee8a3c"/><stop offset="1" stop-color="#d0601c"/></linearGradient>
<radialGradient id="gFace" cx=".42" cy=".3" r=".9"><stop offset="0" stop-color="#1b1b1d"/><stop offset="1" stop-color="#050506"/></radialGradient>
<linearGradient id="gJacket" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2b2c"/><stop offset=".35" stop-color="#4a4a4b"/><stop offset=".7" stop-color="#3e3e3f"/><stop offset="1" stop-color="#232324"/></linearGradient>
<linearGradient id="gScarf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2722c"/><stop offset=".55" stop-color="#ef8a3e"/><stop offset="1" stop-color="#d9672a"/></linearGradient>
<clipPath id="cEgg"><path d="M61 36C84 36 99 53 101 76C103 98 105 124 103 140C102 145.5 98 148 92.5 148L29.5 148C24 148 20 145.5 19 140C17 124 19 98 21 76C23 53 38 36 61 36Z"/></clipPath><clipPath id="cTop"><rect x="-10" y="-10" width="140" height="104"/></clipPath>
<clipPath id="cBot"><rect x="-10" y="86" width="140" height="80"/></clipPath>
<clipPath id="cScarf"><path d="M19.5 86C44 83 78 83 102.5 86L102 96C88 100 76 106 62 120C48 106 34 100 20 96Z"/></clipPath>
</defs>
<ellipse class="petShadow" cx="61" cy="169" rx="36" ry="3.8"/>
<g class="petRoot">
 <path class="leg" d="M37 145L57 145L51.6 164.6C50.4 169 44.8 169.8 42.6 166.2C40.2 162 38 153.4 37 145Z"/>
 <path class="leg" d="M85 145L65 145L70.4 164.6C71.6 169 77.2 169.8 79.4 166.2C81.8 162 84 153.4 85 145Z"/>
 <path class="flipper" d="M21.4 100C13 111 8.4 127 9.6 145C15.4 143 19.6 135 21.4 124Z"/>
 <path class="flipper" d="M100.6 100C109 111 113.6 127 112.4 145C106.6 143 102.4 135 100.6 124Z"/>
 <g class="tailSide" style="opacity:0"><rect class="plugPeg" x="-4" y="-2.4" width="9" height="4.8" rx="1.6"/><ellipse class="plugDisc" rx="3.4" ry="6.4"/><ellipse class="plugRing" rx="2" ry="3.9"/></g><path class="jacket" clip-path="url(#cBot)" d="M61 36C84 36 99 53 101 76C103 98 105 124 103 140C102 145.5 98 148 92.5 148L29.5 148C24 148 20 145.5 19 140C17 124 19 98 21 76C23 53 38 36 61 36Z"/>
 <path class="jacketHem" d="M21 139.4C40 141.6 82 141.6 101 139.4"/>
 <g clip-path="url(#cEgg)"><g class="frontOnly bodyFront"><path class="zip" d="M30.6 99L30.2 144"/><path class="zipTeeth" d="M28.6 100L28.3 143"/>
 <circle class="snap" cx="35.6" cy="132" r="1.3"/>
 <path class="patch" d="M86 104.6L91.4 110M91.6 104.4L86.2 110.2"/>
 
 <rect class="tagBox" x="62" y="127.4" width="13.6" height="2.6" rx=".3"/><text class="tagTiny" x="62.6" y="129.5">RANDOM PLAY</text><text class="tagStaff" x="62" y="133.6">STAFF</text></g></g><g class="backOnly"><path class="backSeam" d="M61 92V140"/><path class="patch small" d="M31.4 108.6L35.4 112.6M35.6 108.4L31.6 112.8"/><g class="plugTail" transform="translate(61 120)"><rect class="plugPeg" x="-2.6" y="-2.6" width="5.2" height="9" rx="1.6"/><circle class="plugDisc" r="6.4"/><circle class="plugRing" r="3.9"/><circle class="plugCore" r="1.6"/></g></g>
 <g class="petHead">
  <g class="earsPar"><g class="ears"><g class="ear earL">
   <path class="earShell dark" d="M36.4 46C32.8 32 31 17.4 34.8 6.8C37.2 0.4 49.6 0.4 51 7C52.8 15 50.4 31 49.8 46Z"/>
   <path class="earIn" d="M39.6 42C38 30 37.2 18.6 40 10.6C41.4 6.8 47.4 6.8 48 10.6C49.2 17.2 47.8 29.6 47 42Z"/>
   <g class="screw" transform="translate(43.8 11.8)"><circle r="3"/><path d="M-1.3-1.3l2.6 2.6M1.3-1.3l-2.6 2.6"/></g>
  </g>
  <g class="ear earR">
   <path class="earShell" d="M71.8 46C72 31 75.4 15.6 82.6 5.4C86.2 0.4 95.6 2.6 94.4 9.4C92.4 19 86.4 31.6 84.8 46Z"/>
   <path class="earIn" d="M75.4 42C76.2 30 79.4 18.8 84.2 10.6C86 7.6 90.6 8.6 90.2 11.8C88.6 20.2 83.6 30.4 82 42Z"/>
   <g class="screw" transform="translate(87 12)"><circle r="3"/><path d="M-1.3-1.3l2.6 2.6M1.3-1.3l-2.6 2.6"/></g>
   <path class="cross" d="M83.6 18.4l2.2 2.2M85.8 18.4l-2.2 2.2M81.4 24.2l2.2 2.2M83.6 24.2l-2.2 2.2M79.8 30l2.2 2.2M82 30l-2.2 2.2M78.4 35.8l2.2 2.2M80.6 35.8l-2.2 2.2"/>
  </g></g></g>
  <path class="hood" clip-path="url(#cTop)" d="M61 36C84 36 99 53 101 76C103 98 105 124 103 140C102 145.5 98 148 92.5 148L29.5 148C24 148 20 145.5 19 140C17 124 19 98 21 76C23 53 38 36 61 36Z"/>
  <path class="scarf scarfBand frontOnly" d="M19.5 86C44 83 78 83 102.5 86L102.5 95.4C78 93 44 93 19.5 95.4Z"/><g clip-path="url(#cEgg)"><g class="frontOnly headFront"><path class="seam" d="M61 36.6C60.6 41 60.6 45 60.8 49"/>
  <path class="face" d="M61 50C79 50 91.4 61 91.4 78L91.4 97L30.6 97L30.6 78C30.6 61 43 50 61 50Z"/>
  <path class="faceStitch" d="M27 92L27 77C27 58.6 41.4 46 61 46C80.6 46 95 58.6 95 77L95 92"/>
  <path class="faceGloss" d="M38 64C41.6 57.6 48 54 55 53.2"/>
  <g class="petEyes"><g class="eyeL" transform="translate(46 77) scale(1.4)"><g class="glyph"></g></g><g class="eyeR" transform="translate(76 77) scale(1.4)"><g class="glyph"></g></g></g>
  
  
  <path class="scarf" d="M19.5 86C44 83 78 83 102.5 86L102 96C88 100 76 106 62 120C48 106 34 100 20 96Z"/>
  <path class="scarfShade" d="M20 96C34 100 48 106 62 120C76 106 88 100 102 96L102 93.6C88 97.8 76 103 62 116.6C48 103 34 97.8 20 93.6Z"/>
  <g clip-path="url(#cScarf)"><g class="scarfDigits" transform="rotate(-12 48 97)"><ellipse cx="36.6" cy="97" rx="8.9" ry="12.8" fill="none" stroke="#fbf8f2" stroke-width="8"/><path d="M57.4 89.2L63.4 84.2L63.4 109.4" fill="none" stroke="#fbf8f2" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g><path class="scarfFold" d="M17 84L40 96L29 105L17 96Z"/><text class="scarfMini" x="60" y="111.4">EOUS</text></g>
  </g></g><g class="frontOnly knotFront"><path class="scarfTail" d="M101 87.4C107 84 114 82 121 79.6C119.4 84.6 116.6 88 113 90C117.6 92.4 120.4 96.4 121.6 101.6C115 99.6 108.6 96.6 103.4 92.6Z"/><ellipse class="knot" cx="102.2" cy="90.2" rx="4" ry="4.6"/></g><g class="petExtra" transform="translate(0 16)"></g><g class="backOnly"><path class="seam" d="M61 36.6C60.4 52 60.4 70 61 86"/><path class="hoodShadeBack" d="M28 62C30 72 31 80 31 86L23 86C21.6 78 22.6 70 28 62Z"/><path class="scarfTail" d="M59.6 92C56 97.6 51.4 103 45.6 107.6C51 108.8 56.4 106 61 97Z"/><path class="scarfTail" d="M62.4 92C66 97.6 70.6 103 76.4 107.6C71 108.8 65.6 106 61 97Z"/><path class="scarf" d="M19.5 86C44 83 78 83 102.5 86L102.5 94.6C78 92 44 92 19.5 94.6Z"/><path class="scarfShade" d="M19.5 92.6C44 90 78 90 102.5 92.6L102.5 94.6C78 92 44 92 19.5 94.6Z"/><ellipse class="knot" cx="61" cy="89.6" rx="4.2" ry="4.4"/></g>
 </g>
</g></svg>`;

  /* ------------------------------------------------------------------ 眼型库 */
  /* 【原型缺项补全】原型只内联了 11 种基础眼型，依赖 assets/eous-eyes.js。
     这里把同源的 21 种整份内联（原创笔画，坐标框 ±7，宿主统一 stroke-width），
     宿主加载了 eous-eyes.js 时用 window.EOUS_EYES 覆盖。 */
  var EYES_BASE = {
    open:     { L: '<circle r="5"/>', R: '<circle r="5"/>' },
    blink:    { L: '<path d="M-5 0H5"/>', R: '<path d="M-5 0H5"/>' },
    happy:    { L: '<path d="M-5 3L0 -3L5 3"/>', R: '<path d="M-5 3L0 -3L5 3"/>' },
    wink:     { L: '<path d="M-4 -5L4 0L-4 5"/>', R: '<circle r="5"/>' },
    closed:   { L: '<path d="M-5 -1Q0 3.5 5 -1"/>', R: '<path d="M-5 -1Q0 3.5 5 -1"/>' },
    smile:    { L: '<path d="M-5 2.5Q0 -5 5 2.5"/>', R: '<path d="M-5 2.5Q0 -5 5 2.5"/>' },
    sad:      { L: '<path d="M-5 3Q0 -3.5 5 -3"/>', R: '<path d="M5 3Q0 -3.5 -5 -3"/>' },
    angry:    { L: '<path d="M-6 -4L5 0Q4 4 0 4Q-5 4 -6 -1Z" fill="currentColor" stroke="none"/>', R: '<path d="M6 -4L-5 0Q-4 4 0 4Q5 4 6 -1Z" fill="currentColor" stroke="none"/>' },
    nervous:  { L: '<path d="M-4 -5L4 0L-4 5"/>', R: '<path d="M4 -5L-4 0L4 5"/>' },
    dizzy:    { L: '<path d="M0 0a1.5 1.5 0 0 1 3 0a3 3 0 0 1 -6 0a4 4 0 0 1 8 0" stroke-width="2.2"/>', R: '<path d="M0 0a1.5 1.5 0 0 1 3 0a3 3 0 0 1 -6 0a4 4 0 0 1 8 0" stroke-width="2.2"/>' },
    heart:    { L: '<path d="M0 5C-6 1 -5.5 -4 -2.5 -4C-1 -4 0 -3 0 -2C0 -3 1 -4 2.5 -4C5.5 -4 6 1 0 5Z" fill="currentColor"/>', R: '<path d="M0 5C-6 1 -5.5 -4 -2.5 -4C-1 -4 0 -3 0 -2C0 -3 1 -4 2.5 -4C5.5 -4 6 1 0 5Z" fill="currentColor"/>' },
    star:     { L: '<path d="M0 -4.8L1.2 -1.7L4.6 -1.5L2 0.7L2.8 3.9L0 2.1L-2.8 3.9L-2 0.7L-4.6 -1.5L-1.2 -1.7Z" fill="currentColor" stroke-width="1.5"/>', R: '<path d="M0 -4.8L1.2 -1.7L4.6 -1.5L2 0.7L2.8 3.9L0 2.1L-2.8 3.9L-2 0.7L-4.6 -1.5L-1.2 -1.7Z" fill="currentColor" stroke-width="1.5"/>' },
    question: { L: '<path d="M-3 -3.5Q-3 -6 0 -6Q3 -6 3 -3.2Q3 -1.2 0 0.4V1.6"/><circle cx="0" cy="5.2" r="1.5" fill="currentColor" stroke="none"/>', R: '<path d="M-3 -3.5Q-3 -6 0 -6Q3 -6 3 -3.2Q3 -1.2 0 0.4V1.6"/><circle cx="0" cy="5.2" r="1.5" fill="currentColor" stroke="none"/>' },
    surprise: { L: '<ellipse rx="6.1" ry="6.8" fill="none" stroke-width="2.2"/>', R: '<ellipse rx="6.1" ry="6.8" fill="none" stroke-width="2.2"/>' },
    sleepy:   { L: '<path d="M-5 3Q0 5.5 5 3"/>', R: '<path d="M-5 3Q0 5.5 5 3"/>' },
    cross:    { L: '<path d="M-4 -4L4 4M4 -4L-4 4"/>', R: '<path d="M-4 -4L4 4M4 -4L-4 4"/>' },
    dots:     { L: '<circle r="2.4" fill="currentColor" stroke="none"/>', R: '<circle r="2.4" fill="currentColor" stroke="none"/>' },
    focus:    { L: '<path d="M-6 -3H6M-4.5 -3A4.5 4.5 0 0 0 4.5 -3"/>', R: '<path d="M-6 -3H6M-4.5 -3A4.5 4.5 0 0 0 4.5 -3"/>' },
    lookDown: { L: '<circle r="5.5"/><circle cy="1.8" r="1.5" fill="currentColor" stroke="none"/>', R: '<circle r="5.5"/><circle cy="1.8" r="1.5" fill="currentColor" stroke="none"/>' },
    sparkle:  { L: '<path d="M0 -6Q1 -1 6 0Q1 1 0 6Q-1 1 -6 0Q-1 -1 0 -6Z" fill="currentColor" stroke-width="1.2"/>', R: '<path d="M0 -6Q1 -1 6 0Q1 1 0 6Q-1 1 -6 0Q-1 -1 0 -6Z" fill="currentColor" stroke-width="1.2"/>' },
    money:    { L: '<path d="M-3.5 -5L0 -0.5L3.5 -5M0 -0.5V5.5M-3.5 2H3.5" stroke-width="2.2"/>', R: '<path d="M-3.5 -5L0 -0.5L3.5 -5M0 -0.5V5.5M-3.5 2H3.5" stroke-width="2.2"/>' }
  };

  /* 原型内置：睁眼 / 低头 / 平眼 / 躺平斜杠（覆盖库内的 open、lookDown） */
  var OFFICIAL = {
    open:     { L: '<circle r="5.1"/>', R: '<circle r="5.1"/>' },
    lookDown: { L: '<circle r="5.1"/><circle cy="2.2" r="1.5" fill="currentColor" stroke="none"/>', R: '<circle r="5.1"/><circle cy="2.2" r="1.5" fill="currentColor" stroke="none"/>' },
    flat:     { L: '<rect x="-5.6" y="-1.5" width="11.2" height="3" rx=".6" fill="currentColor" stroke="none"/>', R: '<rect x="-5.6" y="-1.5" width="11.2" height="3" rx=".6" fill="currentColor" stroke="none"/>' },
    lying:    { L: '<path d="M-1.2-6L1.2 3"/>', R: '<path d="M-1.2-6L1.2 3"/>' }
  };

  /* 【原型缺项补全】头顶符号整份内联（原型依赖外部 eous-eyes.js 的 8 种） */
  var EXTRAS_BASE = {
    zz:      { svg: '<path d="M76 46H86L76 56H86"/><path d="M88 31H94L88 38H94" stroke-width="2.4"/>', cls: 'float' },
    sweat:   { svg: '<path d="M84 33C84 33 79 39 79 42A5 5 0 0 0 89 42C89 39 84 33 84 33Z"/>', cls: 'drip' },
    exclaim: { svg: '<path d="M84 29V43"/><circle cx="84" cy="50" r="1.8" fill="currentColor" stroke="none"/>', cls: 'pop' },
    question:{ svg: '<path d="M80 38Q80 31 86 31Q92 31 92 37Q92 41 86 44V46"/><circle cx="86" cy="53" r="1.8" fill="currentColor" stroke="none"/>', cls: 'pop' },
    dots:    { svg: '<circle cx="78" cy="42" r="2.2" fill="currentColor" stroke="none"/><circle cx="86" cy="42" r="2.2" fill="currentColor" stroke="none"/><circle cx="94" cy="42" r="2.2" fill="currentColor" stroke="none"/>', cls: 'blink3' },
    heart:   { svg: '<path d="M86 50C79 45 78 37 82 36C84 35.5 86 37 86 39C86 37 88 35.5 90 36C94 37 93 45 86 50Z" fill="currentColor" stroke-width="2"/>', cls: 'float' },
    note:    { svg: '<path d="M82 50V36L92 33V47"/><circle cx="79" cy="50" r="3.2" fill="currentColor" stroke="none"/><circle cx="89" cy="47" r="3.2" fill="currentColor" stroke="none"/>', cls: 'float' },
    anger:   { svg: '<g stroke-width="2.4"><path d="M79 36Q83 36 83 32"/><path d="M89 32Q89 36 93 36"/><path d="M79 44Q83 44 83 48"/><path d="M89 48Q89 44 93 44"/></g>', cls: 'pop' }
  };

  var STYLE_ID = 'eous-pet-style';
  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var s = doc.createElement('style');
    s.id = STYLE_ID;
    s.type = 'text/css';
    s.textContent = STYLE;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function nowMs() {
    return (global.performance && global.performance.now) ? global.performance.now() : Date.now();
  }
  function clamp(v, m) { return Math.max(-m, Math.min(m, v)); }

  /* ====================================================================== */
  function create(opts) {
    opts = opts || {};
    injectStyle();

    var el = doc.createElement('div');
    el.className = 'eous-host' + (opts.className ? ' ' + opts.className : '');
    var wpx = opts.width != null ? Number(opts.width) : Math.round(96 * (opts.size != null ? Number(opts.size) : 1));
    if (!(wpx > 0)) wpx = 96;
    el.style.width = wpx + 'px';
    el.style.height = Math.round(wpx * 182 / 130) + 'px';
    el.innerHTML = SVG;

    var svg = el.querySelector('.eous');
    var root = svg.querySelector('.petRoot'), head = svg.querySelector('.petHead'), eyesG = svg.querySelector('.petEyes');
    var eyeLG = svg.querySelector('.eyeL'), eyeRG = svg.querySelector('.eyeR');
    var headFront = svg.querySelector('.headFront'), bodyFront = svg.querySelector('.bodyFront');
    var earsPar = svg.querySelector('.earsPar'), jacket = svg.querySelector('.jacket');
    var legs = svg.querySelectorAll('.leg'), tailSide = svg.querySelector('.tailSide');
    var flips = [].slice.call(svg.querySelectorAll('.flipper'));
    var armFront = doc.createElementNS('http://www.w3.org/2000/svg', 'g'), armClones = [];
    var tailF = svg.querySelector('.knotFront .scarfTail'), knotFront = svg.querySelector('.knotFront');
    var glyphL = svg.querySelector('.eyeL .glyph'), glyphR = svg.querySelector('.eyeR .glyph');
    var extraG = svg.querySelector('.petExtra');
    var still = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener: function () {} };

    var EYES = function () { return Object.assign({}, (global.EOUS_EYES || EYES_BASE), OFFICIAL); };
    var EXTRA = function () { return global.EOUS_EXTRAS || EXTRAS_BASE; };
    var shownExpr = '', shownExtra = '';

    var forceReduce = opts.reducedMotion === true;
    function isStill() { return forceReduce || still.matches; }
    var destroyed = false, running = false, parked = false;
    var raf = 0, timers = [];

    function later(fn, ms) {
      var t = global.setTimeout(function () {
        var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1);
        if (!destroyed) fn();
      }, ms);
      timers.push(t);
      return t;
    }
    function clearTimers() { for (var i = 0; i < timers.length; i++) global.clearTimeout(timers[i]); timers.length = 0; }

    /* ---------------------------------------------------------------- 表情 */
    function paint(expr, extra) {
      var lib = EYES(), e = lib[expr] || EYES_BASE[expr] || lib.open || EYES_BASE.open;
      if (expr !== shownExpr) { glyphL.innerHTML = e.L; glyphR.innerHTML = e.R; shownExpr = expr; }
      if (extra !== shownExtra) {
        var x = extra && (EXTRA()[extra] || EXTRAS_BASE[extra]);
        extraG.innerHTML = x ? x.svg : '';
        extraG.setAttribute('class', 'petExtra' + (x && x.cls ? ' fx-' + x.cls : ''));
        shownExtra = extra;
      }
    }

    /* ---------------------------------------------------------------- 输入 */
    var px = null, py = null, lastInput = nowMs(), hover = false, dragging = false, pulse = null;
    var stateName = 'idle', waitingChoice = false, forcedEye = null, forcedExtra = null;

    /* ---------------------------------------------------------------- 物理 */
    var ears = [
      { el: svg.querySelector('.earL'), base: 0, a: 0, v: 0, x: 43, y: 46 },
      { el: svg.querySelector('.earR'), base: 0, a: 0, v: 0, x: 78.4, y: 46 }
    ];
    armFront.setAttribute('class', 'armFront');
    head.parentNode.insertBefore(armFront, head);
    for (var fi = 0; fi < flips.length; fi++) {
      var c = flips[fi].cloneNode(true);
      c.style.display = 'none';
      armFront.append(c);
      armClones.push(c);
    }

    var isBack = false, backStart = 0, backUntil = 0, yaw = 0, walking = null, walkPhase = 0, wanderPaused = false;
    var nextWalk = nowMs() + 6000, lastT = nowMs();
    var tilt = 0, lookX = 0, lookY = 0, lastX = null, lastY = null, lastTilt = 0, dragSpeed = 0;
    var blinkAt = nowMs() + 2500, blinkEnd = 0, moodUntil = 0, mood = null, nextIdle = nowMs() + 9000;
    var foldUntil = 0, forcedYaw = null, offsetX = 0;

    var IDLE_MOODS = [['wink', null], ['happy', 'note'], ['flat', null], ['heart', 'heart'],
      ['question', 'question'], ['star', null], ['surprise', 'exclaim']];

    function getBounds() {
      var b = null;
      try { b = opts.bounds ? opts.bounds() : null; } catch (e) { b = null; }
      if (!b || !(b.width > 0)) b = { left: 0, top: 0, width: (global.innerWidth || 1000), height: (global.innerHeight || 800) };
      return b;
    }

    /* 换面动画：横向压扁到 0 时切换正／背面（原型 eousTurn 关键帧同款节奏） */
    function turn(toBack) {
      if (isBack === toBack) return;
      isBack = toBack;
      if (isStill()) { svg.classList.toggle('back', toBack); return; }
      svg.classList.remove('turning');
      void svg.getBoundingClientRect();
      svg.classList.add('turning');
      later(function () { svg.classList.toggle('back', toBack); }, 170);
      later(function () { svg.classList.remove('turning'); }, 360);
    }

    /* ---------------------------------------------------------------- 状态 */
    function pickExpression(now) {
      if (forcedEye || forcedExtra) return [forcedEye || 'open', forcedExtra];
      if (pulse && now < pulse.until) return [pulse.expr, pulse.extra];
      if (dragging) return ['nervous', 'sweat'];
      if (now < moodUntil && mood) return mood;
      switch (stateName) {
        case 'thinking': return ['dots', 'dots'];
        case 'waiting': return waitingChoice ? ['question', 'question'] : ['dots', 'dots'];
        case 'reading': return ['lookDown', null];
        case 'dragging': return ['nervous', 'sweat'];
        case 'done': return ['happy', null];
        case 'interrupted': return ['sad', 'sweat'];
        case 'sleep': return ['lying', 'zz'];
        case 'back': return ['open', null];
      }
      if (now - lastInput > 90000) return ['lying', 'zz'];
      if (now - lastInput > 45000) return ['flat', null];
      if (hover) return ['happy', null];
      if (now > nextIdle) {
        if (Math.random() < 0.18) { backStart = now; backUntil = now + 2600; }
        mood = IDLE_MOODS[Math.floor(Math.random() * IDLE_MOODS.length)];
        moodUntil = now + 1400;
        nextIdle = now + 9000 + Math.random() * 9000;
        return mood;
      }
      return ['open', null];
    }

    function refreshFace() {
      var now = nowMs();
      var e = pickExpression(now);
      paint(e[0], e[1]);
    }

    function flash(expr, extra, ms) { pulse = { expr: expr, extra: extra, until: nowMs() + ms }; wake(); }

    /* ---------------------------------------------------------------- 帧 */
    function wake() {
      if (destroyed || running || isStill() || doc.hidden) return;
      running = true;
      parked = false;
      svg.classList.remove('parked');
      lastT = nowMs();
      raf = global.requestAnimationFrame(frame);
    }

    /* 【原型缺项补全】空闲发呆时停掉帧循环，呼吸交给 CSS（原型是常驻 rAF） */
    function park() {
      if (parked || destroyed || isStill()) return;
      parked = true;
      if (raf) { global.cancelAnimationFrame(raf); raf = 0; }
      running = false;
      root.removeAttribute('transform');
      svg.classList.add('parked');
    }

    function frame(now) {
      raf = 0;
      if (destroyed) return;
      if (isStill() || doc.hidden) { running = false; refreshFace(); return; }

      var box = el.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height * .38;

      /* 视线跟随：方向 + 幅度（越远越用力） */
      var tx = 0, ty = 0, tt = 0;
      if (px !== null) {
        var dx0 = px - cx, dy0 = py - cy, d = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1, f = Math.min(1, d / 260);
        tx = dx0 / d * 2.6 * f; ty = dy0 / d * 2 * f; tt = clamp(dx0 / 90, 3);
      }
      lookX += (tx - lookX) * .12; lookY += (ty - lookY) * .12; tilt += (tt - tilt) * .08;

      var vx = lastX === null ? 0 : box.left - lastX, vy = lastY === null ? 0 : box.top - lastY;
      lastX = box.left; lastY = box.top;
      dragSpeed = dragSpeed * .85 + Math.sqrt(vx * vx + vy * vy) * .15;
      var spin = tilt - lastTilt; lastTilt = tilt;

      /* —— 侧身走路：闲时自行溜达，悬停/拖动/有任务时停下（边界来自 opts.bounds） —— */
      var dt = Math.min(64, now - lastT); lastT = now;
      var busy = stateName === 'waiting' || stateName === 'thinking' || stateName === 'reading';
      if (!walking && !wanderPaused && now > nextWalk && !hover && !dragging && !busy && !isBack) {
        var b = getBounds(), cur0 = box.left + box.width / 2;
        var bit = box.width / 2 + 8;
        var lo = b.left + bit, hi = b.left + b.width - bit;
        if (hi < lo) { lo = hi = cur0; }
        var target = b.left + b.width * (.08 + Math.random() * .84);
        if (Math.abs(target - cur0) < 120) target = cur0 + (cur0 < b.left + b.width / 2 ? 1 : -1) * (160 + Math.random() * 120);
        target = Math.max(lo, Math.min(hi, target));
        walking = { target: target, dir: target > cur0 ? 1 : -1 };
        nextWalk = now + 9000 + Math.random() * 12000;
      }
      if (walking && !walking.external && (hover || dragging || busy)) { walking = null; nextWalk = now + 8000; }
      if (walking && walking.external && (dragging || busy)) { walking = null; }
      if (walking) {
        if (walking.external) {
          // 原生桌面窗：位移由主进程完成，这里完整驱动迈腿/摆臂/耳朵/尾巴的走路姿态。
          walkPhase += dt * .015;
        } else {
          var cur = box.left + box.width / 2, step = walking.dir * .05 * dt;
          if ((walking.target - cur) * walking.dir <= Math.abs(step)) {
            walking = null;
          } else {
            offsetX += step;
            el.style.translate = offsetX.toFixed(2) + 'px 0px';   // 用 translate 位移，不动宿主定位
            walkPhase += dt * .015;
          }
        }
      }

      /* 偏航角：setTurn 强制值 > 走路朝向 > 视线 */
      var yawTarget = forcedYaw !== null ? forcedYaw : (walking ? walking.dir * .34 : clamp(lookX / 2.6 * .26, .26));
      yaw += (yawTarget - yaw) * .1;
      var stepLift = walking ? Math.sin(walkPhase) : 0;

      /* 耳根受步态、转头与拖拽驱动。短子步保持不同刷新率下相近的回弹时长。 */
      var frameUnits = Math.max(.01, dt * .06);
      var substeps = Math.ceil(frameUnits), h = frameUnits / substeps;
      for (var ei = 0; ei < ears.length; ei++) {
        var ear = ears[ei], side = ei === 0 ? -1 : 1;
        var targetAngle = ear.base + (ei === 1 && now < foldUntil ? 38 : 0);
        targetAngle += side * stepLift * 3.2;
        targetAngle -= clamp((vx * 3 + spin * 10) / frameUnits, 22);
        targetAngle += side * clamp(vy / frameUnits, 9);
        var stiffness = ei === 0 ? .09 : .072;
        for (var tick = 0; tick < substeps; tick++) {
          ear.v += ((targetAngle - ear.a) * stiffness - ear.v * .34) * h;
          ear.a = clamp(ear.a + ear.v * h, 45);
        }
        ear.el.setAttribute('transform', 'translate(' + (ear.dx || 0).toFixed(2) + ' 0) rotate(' + ear.a.toFixed(2) + ' ' + ear.x + ' ' + ear.y + ')');
      }

      /* 球面投影：x' = x·cosθ + z·sinθ，横向收窄 cosθ−(x/z)·sinθ（th 为实际投影角） */
      var th = yaw * .7, sn = Math.sin(th), cs = Math.cos(th);
      var headT = 'translate(' + (61 + 14 * sn).toFixed(2) + ' 0) scale(' + cs.toFixed(3) + ' 1) translate(-61 0)';
      headFront.setAttribute('transform', headT);
      var eyeK = function (x) { return Math.max(.55, Math.min(1.12, 1 - (x / 36) * (sn / cs))); };
      /* 【原型缺项补全】眼睛改为竖椭圆环（官方睁眼特征），x 收窄仍按球面公式 */
      eyeLG.setAttribute('transform', 'translate(' + (46 + 2 * sn).toFixed(2) + ' 77) scale(' + (1.4 * eyeK(-15)).toFixed(3) + ' 1.5)');
      eyeRG.setAttribute('transform', 'translate(' + (76 + 2 * sn).toFixed(2) + ' 77) scale(' + (1.4 * eyeK(15)).toFixed(3) + ' 1.5)');
      ears[0].dx = -2 * sn + (-17) * (cs - 1); ears[1].dx = -2 * sn + 17 * (cs - 1);
      knotFront.setAttribute('transform', headT);
      /* 结固定在头巾右端：跟着头一起转；朝左转时这一侧转到背面，淡出 */
      // 结在角色左侧（画面右侧）：向右转时转到身后淡出，向左转时转到前面
      knotFront.style.opacity = isBack ? 0 : (th > .2 ? Math.max(0, 1 - (th - .2) * 4).toFixed(2) : 1);
      /* 打结飘带转到背侧淡出 + 背后插销尾巴从背离侧探出 */
      var side = th > 0 ? -1 : 1, vis = Math.max(0, Math.min(1, (Math.abs(th) - .3) / .2));
      tailSide.style.opacity = isBack ? 0 : vis.toFixed(2);
      tailSide.setAttribute('transform', 'translate(' + (61 + side * (39 + 8 * Math.abs(sn))).toFixed(2) + ' 118) scale(' + side + ' 1)');
      bodyFront.setAttribute('transform', 'translate(' + (61 + 12 * sn).toFixed(2) + ' 0) scale(' + cs.toFixed(3) + ' 1) translate(-61 0)');
      jacket.setAttribute('transform', 'translate(61 0) scale(' + (1 - .03 * Math.abs(th)).toFixed(3) + ' 1) translate(-61 0)');
      earsPar.setAttribute('transform', 'translate(0 ' + (walking ? (-Math.abs(stepLift) * 1.6).toFixed(2) : 0) + ')');
      legs[0].setAttribute('transform', 'translate(' + (14 * (1 - cs) + 6 * sn).toFixed(2) + ' ' + (-Math.max(0, stepLift) * 4.8).toFixed(2) + ')');
      legs[1].setAttribute('transform', 'translate(' + (-14 * (1 - cs) + 6 * sn).toFixed(2) + ' ' + (-Math.max(0, -stepLift) * 4.8).toFixed(2) + ')');
      var armT = [
        'translate(' + (40 * (1 - cs)).toFixed(2) + ' 0) rotate(' + (stepLift * 10.5 - yaw * 4).toFixed(2) + ' 21 100)',
        'translate(' + (-40 * (1 - cs)).toFixed(2) + ' 0) rotate(' + (-stepLift * 10.5 - yaw * 4).toFixed(2) + ' 101 100)'
      ];
      /* 侧身时背离朝向一侧的鳍手挪到前排图层显示，不被夹克挡住 */
      var nearArm = isBack ? -1 : th > .12 ? 0 : th < -.12 ? 1 : -1;
      for (var k = 0; k < 2; k++) {
        flips[k].setAttribute('transform', armT[k]);
        armClones[k].setAttribute('transform', armT[k]);
        flips[k].style.display = k === nearArm ? 'none' : '';
        armClones[k].style.display = k === nearArm ? '' : 'none';
      }
      if (tailF) tailF.setAttribute('transform', 'rotate(' + (walking ? Math.sin(walkPhase * 1.7) * 9 : Math.sin(now / 700) * 2.5).toFixed(2) + ' 101 88)');

      /* 呼吸 + 走路上下颠；歪头跟随视线 */
      var bob = walking ? Math.abs(stepLift) * 2.4 : 0;
      var breath = Math.sin(now / 900) * 1 + bob;
      /* 原型缺项补全：90 秒以后「躺平」——身体向一侧歪倒一点点，配合斜杠眼与 zZ */
      var sleepy = stateName === 'sleep' || (stateName === 'idle' && now - lastInput > 90000 && !hover && !dragging);
      var lean = sleepy ? ' rotate(-9 61 176) translate(0 5)' : '';
      root.setAttribute('transform', 'translate(0 ' + (-breath).toFixed(2) + ')' + lean);
      head.setAttribute('transform', 'rotate(' + tilt.toFixed(2) + ' 61 96) translate(' + (lookX * .3).toFixed(2) + ' ' + (breath * .3).toFixed(2) + ')');

      var ex = pickExpression(now);
      paint(ex[0], ex[1]);
      turn(now >= backStart && now < backUntil && !hover && !dragging && !walking);

      /* 眨眼：睁眼/低头/平眼才眨；压扁眼肌 */
      if (now > blinkAt) { blinkEnd = now + 130; blinkAt = now + 2600 + Math.random() * 3600; }
      var canBlink = ex[0] === 'open' || ex[0] === 'lookDown' || ex[0] === 'flat';
      var sy = 1;
      if (canBlink && now < blinkEnd) {
        var elapsed = now - (blinkEnd - 130);
        var openness = elapsed < 40 ? 1 - elapsed / 40 : (elapsed - 40) / 90;
        sy = .12 + .88 * openness * openness * (3 - 2 * openness);
      }
      eyesG.setAttribute('transform', 'translate(' + lookX.toFixed(2) + ' ' + lookY.toFixed(2) + ')');
      for (var gi = 0; gi < 2; gi++) { var gg = [glyphL, glyphR][gi]; gg.setAttribute('transform', 'scale(1 ' + sy + ')'); }

      /* 发呆到 45 秒：停帧、交回 CSS 呼吸；表情由 idleWatch 定时刷新 */
      if (now - lastInput > 45000 && !hover && !dragging && !walking && !isBack &&
          !(pulse && now < pulse.until) && !(mood && now < moodUntil) && stateName === 'idle') {
        park();
        return;
      }
      if (!running) return;
      raf = global.requestAnimationFrame(frame);
    }

    function start() {
      if (destroyed) return;
      if (isStill() || doc.hidden) { running = false; return; }
      wake();
    }

    /* ---------------------------------------------------------------- 事件 */
    var bound = [];
    function on(target, type, fn, o) { target.addEventListener(type, fn, o); bound.push([target, type, fn]); }

    on(doc, 'pointermove', function (e) { px = e.clientX; py = e.clientY; lastInput = nowMs(); }, { passive: true });
    on(doc, 'pointerdown', function () { lastInput = nowMs(); }, { passive: true });
    on(doc, 'keydown', function () { lastInput = nowMs(); }, { passive: true });
    on(doc, 'wheel', function () { lastInput = nowMs(); }, { passive: true });
    on(el, 'pointerenter', function () { hover = true; wake(); refreshFace(); });
    on(el, 'pointerleave', function () { hover = false; });
    on(el, 'pointerdown', function () { dragging = true; lastInput = nowMs(); wake(); });
    on(doc, 'pointerup', function () {
      if (dragging && dragSpeed > 14) flash('dizzy', null, 1400);
      dragging = false;
      refreshFace();
    });
    on(el, 'click', function () { flash('wink', null, 900); wake(); refreshFace(); });
    on(el, 'dblclick', function () { foldUntil = nowMs() + 2200; flash('happy', 'heart', 1500); wake(); refreshFace(); });
    on(doc, 'visibilitychange', function () { if (!doc.hidden) start(); else { running = false; if (raf) { global.cancelAnimationFrame(raf); raf = 0; } } });
    if (still.addEventListener) on(still, 'change', function () { if (isStill()) { running = false; if (raf) { global.cancelAnimationFrame(raf); raf = 0; } refreshFace(); } else start(); });

    /* 定时保底：发呆阈值（45s 平眼 / 90s 躺平）、停帧后的表情刷新 */
    var watchTimer = global.setInterval(function () {
      if (destroyed) return;
      if (stateName !== 'idle') return;
      var now = nowMs();
      if (now - lastInput > 45000) { refreshFace(); }
    }, 1500);

    /* ---------------------------------------------------------------- 公共 API */
    function setState(name, detail) {
      detail = detail || {};
      var prev = stateName;
      stateName = name || 'idle';
      waitingChoice = !!detail.choice;
      if (detail.eye !== undefined) forcedEye = detail.eye || null;
      if (detail.extra !== undefined) forcedExtra = detail.extra || null;
      var now = nowMs();
      if (stateName === 'done') {
        mood = ['happy', 'heart']; moodUntil = now + 1800; backStart = now + 1800; backUntil = now + 1800;
      } else if (stateName === 'interrupted') {
        mood = ['sad', 'sweat']; moodUntil = now + 1600; backStart = now + 1600; backUntil = now + 4600;
      } else if (stateName === 'back') {
        mood = null; backStart = now; backUntil = Number.MAX_SAFE_INTEGER;
      } else {
        mood = null;
        if (stateName !== 'interrupted') { backStart = 0; backUntil = 0; }
      }
      if (prev === 'back' && stateName !== 'back') { backStart = 0; backUntil = 0; turn(false); }
      refreshFace();
      wake();
    }

    function setEye(name) {
      forcedEye = name || null;
      forcedExtra = null;
      refreshFace();
      wake();
    }

    /* lookAt(clientX, clientY)：屏幕坐标；也兼容传归一化方向 (-1..1) */
    function lookAt(x, y) {
      var box = el.getBoundingClientRect();
      if (!box.width) return;
      if (Math.abs(x) <= 1.2 && Math.abs(y) <= 1.2) {
        px = box.left + box.width / 2 + x * box.width;
        py = box.top + box.height * .38 + y * box.height;
      } else {
        px = x; py = y;
      }
      lastInput = nowMs();
      wake();
    }

    /* setTurn(34)：按“看起来转了 34°”给角度（内部换算到投影角 th=yaw*.7） */
    function setTurn(deg) {
      if (deg === null || deg === undefined) forcedYaw = null;
      else forcedYaw = Math.max(-16, Math.min(16, Number(deg) || 0)) * Math.PI / 180 / .7;
      wake();
    }

    /* walk(1) 向右、walk(-1) 向左、walk(0) 停；可选 ms 自动停 */
    function walk(dir, ms) {
      var d = dir > 0 ? 1 : dir < 0 ? -1 : 0;
      if (!d) { walking = null; refreshFace(); return; }
      var box = el.getBoundingClientRect(), b = getBounds();
      var target = d > 0 ? (b.left + b.width - box.width / 2 - 8) : (b.left + box.width / 2 + 8);
      walking = { target: target, dir: d };
      nextWalk = nowMs() + 9000 + Math.random() * 12000;
      if (ms) later(function () { walking = null; refreshFace(); }, ms);
      wake();
    }

    /* walkTo(pct)：按主区百分比走，目标夹在可视区半边内，不越界 */
    function walkTo(pct) {
      var box = el.getBoundingClientRect(), b = getBounds();
      var minX = b.left + box.width / 2 + 8;
      var maxX = b.left + b.width - box.width / 2 - 8;
      if (maxX < minX) { minX = maxX = (minX + maxX) / 2; }
      var target = Math.max(minX, Math.min(maxX, b.left + b.width * (Number(pct) || 0) / 100));
      var cur = box.left + box.width / 2;
      if (Math.abs(target - cur) < 1) { walking = null; return; }
      walking = { target: target, dir: target > cur ? 1 : -1 };
      wake();
    }

    /* setWalkPose(dir)：外部容器负责位移，只向伊埃斯提供走路方向与姿态。 */
    function setWalkPose(dir) {
      var d = dir > 0 ? 1 : dir < 0 ? -1 : 0;
      if (d) {
        // 原生透明窗切回穿透时会漏收 pointerleave，开走时主动复位陈旧 hover/dragging 防止 16ms 后被清零。
        hover = false;
        dragging = false;
        lastInput = nowMs();
      }
      walking = d ? { external: true, target: null, dir: d } : null;
      nextWalk = nowMs() + 9000;
      refreshFace();
      wake();
    }

    /* pauseWander(on)：暂停/恢复自动溜达，调试与自动化测试用 */
    function pauseWander(on) {
      wanderPaused = !!on;
      if (wanderPaused) { walking = null; refreshFace(); }
      wake();
    }

    function destroy() {
      destroyed = true;
      if (raf) { global.cancelAnimationFrame(raf); raf = 0; }
      clearTimers();
      global.clearInterval(watchTimer);
      for (var i = 0; i < bound.length; i++) {
        try { bound[i][0].removeEventListener(bound[i][1], bound[i][2]); } catch (e) {}
      }
      bound.length = 0;
      if (el.parentNode) el.parentNode.removeChild(el);
    }

    /* ---------------------------------------------------------------- 初始化 */
    for (var ii = 0; ii < ears.length; ii++) ears[ii].el.setAttribute('transform', 'rotate(0 ' + ears[ii].x + ' 46)');
    paint('open', null);
    if (opts.reducedMotion === true) svg.classList.add('still');
    if (opts.eye) forcedEye = opts.eye;
    if (opts.state && opts.state !== 'idle') setState(opts.state);
    if (opts.turn !== undefined) setTurn(opts.turn);
    refreshFace();
    start();

    return {
      el: el,
      svg: svg,
      setState: setState,
      setEye: setEye,
      lookAt: lookAt,
      setTurn: setTurn,
      walk: walk,
      walkTo: walkTo,
      setWalkPose: setWalkPose,
      pauseWander: pauseWander,
      destroy: destroy,
      _state: function () { return { state: stateName, back: isBack, yaw: Math.round(yaw * .7 * 180 / Math.PI), eye: shownExpr, extra: shownExtra }; }
    };
  }

  global.EOUS = {
    create: create,
    version: '1.0.0',
    eyes: function () { return Object.assign({}, (global.EOUS_EYES || EYES_BASE), OFFICIAL); }
  };
})(window, document);

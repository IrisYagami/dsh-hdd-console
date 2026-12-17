/* Eous (伊埃斯) eye expression library — original LED-glyph strokes.
 * Eye-local coords: box x,y in [-7,7], centered at (0,0). Nothing goes below +9.
 * Host sets stroke="currentColor" stroke-width=3, round caps/joins, fill none.
 */
(function () {
  var dot = function (cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="currentColor" stroke="none"/>';
  };

  // Shared shapes
  var ring = '<circle r="5"/>';
  var heart = '<path d="M0 5C-6 1 -5.5 -4 -2.5 -4C-1 -4 0 -3 0 -2C0 -3 1 -4 2.5 -4C5.5 -4 6 1 0 5Z" fill="currentColor"/>';
  var star = '<path d="M0 -4.8L1.2 -1.7L4.6 -1.5L2 0.7L2.8 3.9L0 2.1L-2.8 3.9L-2 0.7L-4.6 -1.5L-1.2 -1.7Z" fill="currentColor" stroke-width="1.5"/>';
  var spiral = '<path d="M0 0a1.5 1.5 0 0 1 3 0a3 3 0 0 1 -6 0a4 4 0 0 1 8 0" stroke-width="2.2"/>';
  var question =
    '<path d="M-3 -3.5Q-3 -6 0 -6Q3 -6 3 -3.2Q3 -1.2 0 0.4V1.6"/>' + dot(0, 5.2, 1.5);

  window.EOUS_EYES = {
    open:     { L: ring, R: ring, label: '睁眼' },
    blink:    { L: '<path d="M-5 0H5"/>', R: '<path d="M-5 0H5"/>', label: '眨眼' },
    happy:    { L: '<path d="M-5 3L0 -3L5 3"/>', R: '<path d="M-5 3L0 -3L5 3"/>', label: '开心' },
    wink:     { L: '<path d="M-4 -5L4 0L-4 5"/>', R: ring, label: '眨一只眼' },
    closed:   { L: '<path d="M-5 -1Q0 3.5 5 -1"/>', R: '<path d="M-5 -1Q0 3.5 5 -1"/>', label: '闭眼' },
    smile:    { L: '<path d="M-5 2.5Q0 -5 5 2.5"/>', R: '<path d="M-5 2.5Q0 -5 5 2.5"/>', label: '微笑' },
    sad:      { L: '<path d="M-5 3Q0 -3.5 5 -3"/>', R: '<path d="M5 3Q0 -3.5 -5 -3"/>', label: '难过' },
    angry:    {
      L: '<path d="M-6 -4L5 0Q4 4 0 4Q-5 4 -6 -1Z" fill="currentColor" stroke="none"/>',
      R: '<path d="M6 -4L-5 0Q-4 4 0 4Q5 4 6 -1Z" fill="currentColor" stroke="none"/>',
      label: '生气'
    },
    nervous:  { L: '<path d="M-4 -5L4 0L-4 5"/>', R: '<path d="M4 -5L-4 0L4 5"/>', label: '紧张' },
    dizzy:    { L: spiral, R: spiral, label: '晕眩' },
    heart:    { L: heart, R: heart, label: '爱心' },
    star:     { L: star, R: star, label: '星星眼' },
    question: { L: question, R: question, label: '疑问' },
    surprise: {
      L: '<ellipse rx="6.1" ry="6.8" fill="none" stroke-width="2.2"/>',
      R: '<ellipse rx="6.1" ry="6.8" fill="none" stroke-width="2.2"/>',
      label: '惊讶'
    },
    sleepy:   { L: '<path d="M-5 3Q0 5.5 5 3"/>', R: '<path d="M-5 3Q0 5.5 5 3"/>', label: '犯困' },
    cross:    { L: '<path d="M-4 -4L4 4M4 -4L-4 4"/>', R: '<path d="M-4 -4L4 4M4 -4L-4 4"/>', label: '出错' },
    dots:     { L: dot(0, 0, 2.4), R: dot(0, 0, 2.4), label: '思考' },
    focus:    {
      L: '<path d="M-6 -3H6M-4.5 -3A4.5 4.5 0 0 0 4.5 -3"/>',
      R: '<path d="M-6 -3H6M-4.5 -3A4.5 4.5 0 0 0 4.5 -3"/>',
      label: '专注'
    },
    lookDown: {
      L: '<circle r="5.5"/>' + dot(0, 1.8, 1.5),
      R: '<circle r="5.5"/>' + dot(0, 1.8, 1.5),
      label: '低头看'
    },
    sparkle:  {
      L: '<path d="M0 -6Q1 -1 6 0Q1 1 0 6Q-1 1 -6 0Q-1 -1 0 -6Z" fill="currentColor" stroke-width="1.2"/>',
      R: '<path d="M0 -6Q1 -1 6 0Q1 1 0 6Q-1 1 -6 0Q-1 -1 0 -6Z" fill="currentColor" stroke-width="1.2"/>',
      label: '闪亮'
    },
    money:    {
      L: '<path d="M-3.5 -5L0 -0.5L3.5 -5M0 -0.5V5.5M-3.5 2H3.5" stroke-width="2.2"/>',
      R: '<path d="M-3.5 -5L0 -0.5L3.5 -5M0 -0.5V5.5M-3.5 2H3.5" stroke-width="2.2"/>',
      label: '财迷 ¥'
    }
  };

  // Overlays in FACE coords (120-wide viewBox), stroke="currentColor" inherited from host group.
  window.EOUS_EXTRAS = {
    zz:      { svg: '<path d="M76 46H86L76 56H86"/><path d="M88 31H94L88 38H94" stroke-width="2.4"/>', label: '睡觉 zZ', cls: 'float' },
    sweat:   { svg: '<path d="M84 33C84 33 79 39 79 42A5 5 0 0 0 89 42C89 39 84 33 84 33Z"/>', label: '冷汗', cls: 'drip' },
    exclaim: { svg: '<path d="M84 29V43"/><circle cx="84" cy="50" r="1.8" fill="currentColor" stroke="none"/>', label: '感叹 !', cls: 'pop' },
    question:{ svg: '<path d="M80 38Q80 31 86 31Q92 31 92 37Q92 41 86 44V46"/><circle cx="86" cy="53" r="1.8" fill="currentColor" stroke="none"/>', label: '疑问 ?', cls: 'pop' },
    dots:    { svg: '<circle cx="78" cy="42" r="2.2" fill="currentColor" stroke="none"/><circle cx="86" cy="42" r="2.2" fill="currentColor" stroke="none"/><circle cx="94" cy="42" r="2.2" fill="currentColor" stroke="none"/>', label: '思考 …', cls: 'blink3' },
    heart:   { svg: '<path d="M86 50C79 45 78 37 82 36C84 35.5 86 37 86 39C86 37 88 35.5 90 36C94 37 93 45 86 50Z" fill="currentColor" stroke-width="2"/>', label: '爱心飘', cls: 'float' },
    note:    { svg: '<path d="M82 50V36L92 33V47"/><circle cx="79" cy="50" r="3.2" fill="currentColor" stroke="none"/><circle cx="89" cy="47" r="3.2" fill="currentColor" stroke="none"/>', label: '音符', cls: 'float' },
    anger:   { svg: '<g stroke-width="2.4"><path d="M79 36Q83 36 83 32"/><path d="M89 32Q89 36 93 36"/><path d="M79 44Q83 44 83 48"/><path d="M89 48Q89 44 93 44"/></g>', label: '青筋 #', cls: 'pop' }
  };
})();

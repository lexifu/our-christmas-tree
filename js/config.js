/* ============================================================
 * Our Christmas Tree · 文案与配置
 * 可以改这里的称呼：也可在链接后加 ?to=她的名字&from=你的名字 覆盖
 * ============================================================ */
window.LOVE_CONFIG = {
  to: '我最喜欢的你',
  from: '永远偏爱你的我',
  dateLabel: '2026.12.25',
  year: '2026',
  siteTitle: '给你的一棵圣诞树 · Merry Christmas',

  loading: {
    line: '正在为你点亮星星',
    note: '把 20 个瞬间挂到树上，需要一点点时间。'
  },

  intro: {
    eyebrow: 'MERRY CHRISTMAS · 2026',
    title: '给你的一棵圣诞树',
    script: 'Merry Christmas, my love',
    subtitle: '20 个关于你的瞬间，被我挂成了一整棵会发光的树。',
    giftHint: '这是一份，只为你准备的圣诞礼物',
    button: '轻触，拆开我的心意',
    soundHint: '建议开启声音，慢慢看 ♪',
    tiny: 'A LITTLE GIFT, A WHOLE LOT OF LOVE'
  },

  hud: {
    topLeft: 'TO 我最喜欢的你',
    title: 'Merry Christmas',
    titleSub: 'to my one and only',
    hint: '轻触树上的星星，打开我们的回忆',
    dragHint: '拖动，旋转这片星河',
    progress: '已点亮 {viewed} / {total}',
    progressZero: '20 颗星，等你去点亮',
    progressAll: '20 颗星，都亮了',
    allMemories: '全部回忆',
    wish: '点亮心愿 ♥',
    wishShort: '有一句话想对你说',
    footer: '愿这一树星光，都落在你身上。',
    soundOn: '音乐已开启',
    soundOff: '音乐已关闭',
    tip: '每颗星里，都藏着一个你。'
  },

  viewer: {
    eyebrow: 'OUR MEMORY',
    starOf: '第 {n} 颗星',
    photoLabel: 'PHOTO',
    videoLabel: 'VIDEO',
    swipeHint: '左右滑动 · 翻阅我们的星星',
    prev: '上一颗',
    next: '下一颗',
    close: '回到圣诞树',
    closeShort: '关闭',
    play: '播放这段回忆',
    pause: '暂停',
    playedAll: '20 颗星，都亮了。',
    playedAllCta: '现在，可以听听我的心愿吗？',
    playedAllAction: '拆开心愿',
    toastOpened: '已点亮第 {n} 颗星',
    videoUnsupported: '这段视频暂时播不了，换一颗星星看看吧。',
    photoMissing: '这张照片暂时走丢了，换一颗星星看看吧。'
  },

  gallery: {
    eyebrow: 'OUR 20 MOMENTS',
    title: '我们的二十个瞬间',
    sub: '7 张照片 · 13 段视频，每一帧都是你。',
    photoCount: '{count} 张照片',
    videoCount: '{count} 段视频',
    hint: '点任意一颗星，打开那一刻',
    close: '回到圣诞树',
    cta: '翻完了？听听我的心愿 ♥',
    viewed: '已点亮 {viewed} / {total}',
    empty: '回忆正在赶来的路上，稍等片刻。'
  },

  finale: {
    eyebrow: 'A SECRET WISH',
    entry: '有一句话，我在心里练习了很多遍。',
    entrySub: '可以，给我一点勇气吗？',
    entryButton: '我准备好了',
    letterTitle: '亲爱的你：',
    letterLines: [
      '遇见你以后，我开始偷偷期待每一个节日。',
      '今年的圣诞愿望，不是礼物，也不是雪，',
      '而是——以后每一个圣诞节，身边都有你。'
    ],
    questionPre: '所以，可以让我有幸，',
    question: '你愿意，做我的女朋友吗？',
    questionSub: '不是一时兴起，是想了很久、很认真的那种喜欢。',
    yes: '我愿意 ♡',
    no: '让我再想想',
    noReplyTitle: '没关系，我等你。',
    noReplyBody: '等你想好了，这个按钮会一直在这里。',
    noReplySmall: '毕竟，我已经等了这么久，不差这一小会儿。',
    yesEyebrow: 'SHE SAID YES ♡',
    yesTitle: '谢谢你，愿意',
    yesBody: '从今天起，每一个下雪的日子，都有我陪你把圣诞过成童话。',
    yesBody2: '往后的每一个圣诞，都请多指教。',
    yesDate: '2026.12.25 · 我们的第一个圣诞',
    yesSignature: '永远偏爱你的我',
    replay: '再看一遍我们的回忆',
    stay: '就停在这一刻',
    close: '回到圣诞树',
    small: '不管答案是什么，这棵树都只为你亮着。',
    merry: '圣诞快乐，我的女孩。'
  },

  share: {
    aria: '分享这份心意',
    message: '点右上角 ··· 就能把这份心意分享出去啦'
  },

  fallback: {
    title: '你的浏览器没有点亮 3D 魔法',
    body: '没关系，我们的回忆依然在这里闪闪发光。',
    action: '打开我们的二十个瞬间'
  },

  music: {
    defaultOn: true,
    // 音乐作者交付的 YES 魔音（3.6s 琶音 + 钟琴绽放 + 轻微 boom）；music 保持 1.0 时音量需 ≤0.65 以免削波
    sfx: ['assets/audio/yes.mp3'],
    sfxVolume: 0.62
  }
};

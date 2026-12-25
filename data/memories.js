/* ============================================================
 * Our Christmas Tree · 20 颗回忆星盏
 * 顺序固定（下标 0–19 对应 onSelect(index) 与画廊顺序）。
 * 文案 / 标题按 DESIGN_BRIEF.md 3.1 表格；可润色但不得改意。
 *
 * 字段：
 *   id        m01..m20
 *   type      'photo' | 'video'
 *   src       assets/media/photo-0X.jpg 或 assets/media/video-XX.mp4（H.264/AAC/faststart）
 *   thumb     assets/thumbs/mXX.jpg（480×480 方图，纯方图，由 UI 裁圆）
 *   poster    视频竖版封面（assets/media/poster-mXX.jpg）；照片为 null
 *   width     媒体实际宽（photo 原图 / video 成品）
 *   height    媒体实际高
 *   duration  视频实际时长（秒，转码后容器时长）；照片为 null
 *   title     标题
 *   caption   一句话文案
 * ============================================================ */
window.MEMORIES = [
  {
    id: 'm01',
    type: 'photo',
    src: 'assets/media/photo-01.jpg',
    thumb: 'assets/thumbs/m01.jpg',
    poster: null,
    width: 1080,
    height: 1920,
    duration: null,
    title: '鬼马时刻',
    caption: '你冲镜头做鬼脸的那一秒，我的冬天忽然就亮了。'
  },
  {
    id: 'm02',
    type: 'video',
    src: 'assets/media/video-01.mp4',
    thumb: 'assets/thumbs/m02.jpg',
    poster: 'assets/media/poster-m02.jpg',
    width: 720,
    height: 1280,
    duration: 11.91,
    title: '笑起来真好看',
    caption: '你一笑，连雪花都忘了落。'
  },
  {
    id: 'm03',
    type: 'photo',
    src: 'assets/media/photo-02.jpg',
    thumb: 'assets/thumbs/m03.jpg',
    poster: null,
    width: 1080,
    height: 1920,
    duration: null,
    title: '可爱暴击',
    caption: '被你可爱到，举双手投降。'
  },
  {
    id: 'm04',
    type: 'video',
    src: 'assets/media/video-12.mp4',
    thumb: 'assets/thumbs/m04.jpg',
    poster: 'assets/media/poster-m04.jpg',
    width: 544,
    height: 960,
    duration: 7.32,
    title: '圣诞限定',
    caption: '圣诞帽戴在你头上，愿望就落了地。'
  },
  {
    id: 'm05',
    type: 'photo',
    src: 'assets/media/photo-03.jpg',
    thumb: 'assets/thumbs/m05.jpg',
    poster: null,
    width: 1080,
    height: 1920,
    duration: null,
    title: '星河入眼',
    caption: '你的眼睛里，好像装着整片星河。'
  },
  {
    id: 'm06',
    type: 'video',
    src: 'assets/media/video-03.mp4',
    thumb: 'assets/thumbs/m06.jpg',
    poster: 'assets/media/poster-m06.jpg',
    width: 720,
    height: 1280,
    duration: 2.42,
    title: '怦然心动',
    caption: '眼镜后面的那一眼，我记了好久。'
  },
  {
    id: 'm07',
    type: 'photo',
    src: 'assets/media/photo-04.jpg',
    thumb: 'assets/thumbs/m07.jpg',
    poster: null,
    width: 1215,
    height: 2160,
    duration: null,
    title: '一起胡闹',
    caption: '陪你奇奇怪怪，也陪你可可爱爱。'
  },
  {
    id: 'm08',
    type: 'video',
    src: 'assets/media/video-10.mp4',
    thumb: 'assets/thumbs/m08.jpg',
    poster: 'assets/media/poster-m08.jpg',
    width: 720,
    height: 1280,
    duration: 5.96,
    title: '星星点点',
    caption: '你眨眨眼，我的世界就亮了。'
  },
  {
    id: 'm09',
    type: 'photo',
    src: 'assets/media/photo-05.jpg',
    thumb: 'assets/thumbs/m09.jpg',
    poster: null,
    width: 935,
    height: 1631,
    duration: null,
    title: '心动伪装',
    caption: '你有一百种可爱，我有一百零一次心动。'
  },
  {
    id: 'm10',
    type: 'video',
    src: 'assets/media/video-09.mp4',
    thumb: 'assets/thumbs/m10.jpg',
    poster: 'assets/media/poster-m10.jpg',
    width: 720,
    height: 1280,
    duration: 5.81,
    title: '想抱抱你',
    caption: '抱着毛茸茸帽子的你，让我好想抱抱你。'
  },
  {
    id: 'm11',
    type: 'photo',
    src: 'assets/media/photo-06.jpg',
    thumb: 'assets/thumbs/m11.jpg',
    poster: null,
    width: 1773,
    height: 2364,
    duration: null,
    title: '人间烟火',
    caption: '想和你吃很多很多顿饭，把日子过成喜欢的样子。'
  },
  {
    id: 'm12',
    type: 'video',
    src: 'assets/media/video-06.mp4',
    thumb: 'assets/thumbs/m12.jpg',
    poster: 'assets/media/poster-m12.jpg',
    width: 720,
    height: 1280,
    duration: 2.60,
    title: '风也温柔',
    caption: '风从你那边吹过来，我就心动了。'
  },
  {
    id: 'm13',
    type: 'photo',
    src: 'assets/media/photo-07.jpg',
    thumb: 'assets/thumbs/m13.jpg',
    poster: null,
    width: 1206,
    height: 2622,
    duration: null,
    title: '连线心动',
    caption: '隔着屏幕，也想把整个拥抱递给你。'
  },
  {
    id: 'm14',
    type: 'video',
    src: 'assets/media/video-02.mp4',
    thumb: 'assets/thumbs/m14.jpg',
    poster: 'assets/media/poster-m14.jpg',
    width: 720,
    height: 1280,
    duration: 5.26,
    title: '偷看你的三百次',
    caption: '你低头的那一刻，世界都安静了。'
  },
  {
    id: 'm15',
    type: 'video',
    src: 'assets/media/video-04.mp4',
    thumb: 'assets/thumbs/m15.jpg',
    poster: 'assets/media/poster-m15.jpg',
    width: 540,
    height: 960,
    duration: 2.72,
    title: '小猫胡须',
    caption: '小猫胡须是你的限定款，心动是我的常驻款。'
  },
  {
    id: 'm16',
    type: 'video',
    src: 'assets/media/video-05.mp4',
    thumb: 'assets/thumbs/m16.jpg',
    poster: 'assets/media/poster-m16.jpg',
    width: 720,
    height: 1280,
    duration: 15.51,
    title: '你的世界',
    caption: '你的热闹，我想挤进去一辈子。'
  },
  {
    id: 'm17',
    type: 'video',
    src: 'assets/media/video-07.mp4',
    thumb: 'assets/thumbs/m17.jpg',
    poster: 'assets/media/poster-m17.jpg',
    width: 720,
    height: 1280,
    duration: 9.15,
    title: '靠近你',
    caption: '靠近一点，再靠近一点，就住进我心里了。'
  },
  {
    id: 'm18',
    type: 'video',
    src: 'assets/media/video-08.mp4',
    thumb: 'assets/thumbs/m18.jpg',
    poster: 'assets/media/poster-m18.jpg',
    width: 544,
    height: 960,
    duration: 8.70,
    title: '托腮想你',
    caption: '你托着腮，我托着整颗心。'
  },
  {
    id: 'm19',
    type: 'video',
    src: 'assets/media/video-11.mp4',
    thumb: 'assets/thumbs/m19.jpg',
    poster: 'assets/media/poster-m19.jpg',
    width: 720,
    height: 1280,
    duration: 12.15,
    title: '夜色温柔',
    caption: '夜色里，你一笑，路灯都多余。'
  },
  {
    id: 'm20',
    type: 'video',
    src: 'assets/media/video-13.mp4',
    thumb: 'assets/thumbs/m20.jpg',
    poster: 'assets/media/poster-m20.jpg',
    width: 544,
    height: 960,
    duration: 11.50,
    title: '愿望是你',
    caption: '我的圣诞愿望，每一帧都是你。'
  }
];

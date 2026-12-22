// ---------------------------------------------------------------------------
// i18n — Chinese / English, persisted in localStorage
// ---------------------------------------------------------------------------
const DICT = {
  zh: {
    htmlLang: 'zh-CN',
    pageTitle: '拾光圣诞树 · Magic Christmas Tree',
    loading: '正在点亮圣诞树…',
    brandSub: '拾光圣诞树 · 用手势点亮回忆',
    privacyBadge: '隐私优先 · 照片不上传',
    privacyBadgeTitle: '你的照片和视频只在本机处理，不会上传到任何服务器',
    pipLabel: '手势感应',
    guideFist: '握拳 · 聚成树',
    guidePalm: '张手 · 散成星河',
    guidePoint: '单指 · 看照片',
    guideNext: '两指 ✌ · 下一张',
    btnPhoto: '上传照片',
    btnVideo: '上传视频',
    btnCameraOn: '开启手势',
    btnCameraOff: '关闭手势',
    btnViewPhotos: '看照片',
    btnForm: '聚拢 / 散开',
    btnClean: '纯净模式',
    btnCleanExit: '退出纯净模式',
    btnTvOn: '电视模式',
    btnTvOff: '退出电视',
    themeNextTitle: '切换下一个主题',
    toastCleanOn: '纯净模式 · 点右上角退出，或动一下鼠标 / 手势 / 轻触画面唤起控件',
    focusAlt: '回忆照片',
    focusCaption: '照片自动轮播 · ✌ 两指翻下一张 · 点小照片直接跳转 · 张手 / ✕ 返回圣诞树',
    demoFlag: '示例照片 · 上传自己的照片即可替换',
    toastDemoReady: '已放上 6 张示例照片：点「看照片」或伸出单指就能浏览，上传自己的照片会自动替换',
    toastDemoReplaced: '示例照片已换成你的回忆，刷新页面可回到示例',
    focusCloseTitle: '关闭照片，返回圣诞树',
    focusPrev: '上一张',
    focusNext: '下一张',
    focusPause: '暂停轮播',
    focusPlay: '自动轮播',
    focusExit: '返回圣诞树',
    privacyTitle: '你的回忆只属于你。',
    privacyBody: '照片和视频通过浏览器本地地址播放，刷新即消失；摄像头画面只在本机用于识别手势，不录制、不上传。页面自带的几张示例照片是 CC0 / 公有领域素材，仅用于演示。本站没有服务器存储、账号与付费；仅有一项匿名访问统计（Cloudflare，无 Cookie、不识别个人），只记录页面访问量，不碰照片与摄像头。',
    settings: '设置',
    settingsClose: '收起',
    langLabel: '语言',
    themeLabel: '圣诞主题',
    musicLabel: '背景音乐',
    volumeLabel: '音量',
    creditsLabel: '音乐授权',
    creditsBody: '以下曲目均为公有领域或「可免费商用、无需署名」，音频随本站一起托管，不依赖第三方。',
    musicHint: '点 ♪ 开启圣诞旋律',
    langSwitch: 'EN',
    langSwitchTitle: 'Switch to English',
    toastPhotosLoaded: (n) => `已挂上 ${n} 张回忆 ✨`,
    toastGestureStarting: '正在启动手势识别…',
    toastCameraReady: '摄像头已开启，正在加载手势模型…',
    toastModelLoading: '正在重新加载手势模型…',
    toastModelError: '手势模型加载失败：检查网络后点「开启手势」重试；其他功能仍可正常使用',
    toastGestureOn: '手势已开启：握拳聚拢 / 张手散开 / 单指看照片 / 看照片时两指 ✌ 翻下一张（不用挥手，手放回来不会倒退）/ 平时两指换主题；照片还会自动轮播，张手或握拳退出。右下角小窗实时显示识别结果',
    toastCameraError: '无法开启摄像头：请允许权限并用 HTTPS 或 localhost 打开',
    toastTvOn: '电视模式：已放大界面、开启手势并防止息屏，无需键盘',
    toastTvOff: '已退出电视模式',
    toastTvCameraError: '电视模式已就绪，但摄像头未开启：允许权限后点「开启手势」即可',
    toastTvHint: '接了摄像头的电视？点「电视模式」一键全屏 + 开手势，全部操作都能用手势或大按钮完成',
    toastFullscreenError: '浏览器未允许全屏，其余电视模式功能仍可使用',
    hudFist: '✊ 聚成树',
    hudPalm: '✋ 散成星河',
    hudPoint: '☝ 看照片',
    hudPeace: '✌ 换主题',
    hudPeaceNext: '✌ 下一张',
    hudSearching: '把手放到摄像头前',
    hudNoHand: '没检测到手 · 靠近镜头、正对摄像头并保证光线',
    hudLoading: '手势模型加载中…',
    hudModelError: '模型未加载 · 点「开启手势」重试',
    toastVideoLoaded: '视频已放上树，点一下可暂停/播放',
    toastVideoPending: '视频已载入，点一下画面播放',
    toastNeedPhotos: '先上传几张照片吧',
    toastTheme: (n) => `已切换：${n}`,
    toastMusicOn: (n) => `♪ ${n}`,
    toastMusicOff: '音乐已暂停',
    toastAudioError: '音频载入失败，换一首试试',
  },
  en: {
    htmlLang: 'en',
    pageTitle: 'Magic Christmas Tree · 拾光圣诞树',
    loading: 'Lighting up the tree…',
    brandSub: 'Magic Christmas Tree · light up memories with a gesture',
    privacyBadge: 'Privacy first · nothing uploaded',
    privacyBadgeTitle: 'Your photos and videos stay on this device — nothing is sent to any server',
    pipLabel: 'Gesture cam',
    guideFist: 'Fist · gather',
    guidePalm: 'Open palm · scatter',
    guidePoint: 'One finger · photos',
    guideNext: 'V sign · next photo',
    btnPhoto: 'Add photos',
    btnVideo: 'Add video',
    btnCameraOn: 'Enable gestures',
    btnCameraOff: 'Disable gestures',
    btnViewPhotos: 'View photos',
    btnForm: 'Gather / Scatter',
    btnClean: 'Clean view',
    btnCleanExit: 'Exit clean view',
    btnTvOn: 'TV mode',
    btnTvOff: 'Exit TV',
    themeNextTitle: 'Next theme',
    toastCleanOn: 'Clean view · tap the exit button, or move / gesture / tap to reveal controls',
    focusAlt: 'Memory photo',
    focusCaption: 'Auto-advancing · V sign for the next photo · tap a small print to jump · open palm / ✕ to go back',
    demoFlag: 'Sample photos · add your own to replace them',
    toastDemoReady: '6 sample photos are on the tree: tap "View photos" or point one finger to browse; adding your own replaces them',
    toastDemoReplaced: 'Samples replaced by your memories — refresh to see the samples again',
    focusCloseTitle: 'Close the photo and return to the tree',
    focusPrev: 'Previous',
    focusNext: 'Next',
    focusPause: 'Pause slideshow',
    focusPlay: 'Start slideshow',
    focusExit: 'Back to tree',
    privacyTitle: 'Your memories stay yours.',
    privacyBody: 'Photos and videos play from local browser URLs and vanish on refresh. Camera frames are used only on this device for gesture detection — never recorded, never uploaded. The built-in sample photos are CC0 / public-domain material, only for the demo. No server storage, no accounts, no payments. The site uses one anonymous, cookie-free visit counter (Cloudflare) that records page views only — never your photos or camera.',
    settings: 'Settings',
    settingsClose: 'Close',
    langLabel: 'Language',
    themeLabel: 'Theme',
    musicLabel: 'Music',
    volumeLabel: 'Volume',
    creditsLabel: 'Music credits',
    creditsBody: 'All tracks are public domain or free for commercial use with no attribution required, hosted with this site — no third-party calls.',
    musicHint: 'Tap ♪ for some Christmas cheer',
    langSwitch: '中文',
    langSwitchTitle: '切换到中文',
    toastPhotosLoaded: (n) => `${n} ${n === 1 ? 'memory' : 'memories'} hung on the tree ✨`,
    toastGestureStarting: 'Starting gesture recognition…',
    toastCameraReady: 'Camera on — loading the gesture model…',
    toastModelLoading: 'Retrying the gesture model…',
    toastModelError: 'Gesture model failed to load: check the network and tap "Enable gestures" to retry; everything else still works',
    toastGestureOn: 'Gestures on: fist gather / open palm scatter / one finger opens photos / while browsing, a V sign advances one photo (no swiping, no return-stroke mistakes) / elsewhere a V sign changes the theme · photos also auto-advance; palm or fist exits. The preview shows what is recognised in real time',
    toastCameraError: 'Camera unavailable: allow permission and open over HTTPS or localhost',
    toastTvOn: 'TV mode: bigger UI, gestures on, screen kept awake — no keyboard needed',
    toastTvOff: 'TV mode off',
    toastTvCameraError: 'TV mode is ready, but the camera did not start — allow access, then tap "Enable gestures"',
    toastTvHint: 'On a TV with a camera? Tap "TV mode" for fullscreen + gestures; everything works by gesture or big buttons',
    toastFullscreenError: 'Fullscreen was blocked; the rest of TV mode still works',
    hudFist: '✊ Gather',
    hudPalm: '✋ Scatter',
    hudPoint: '☝ Photos',
    hudPeace: '✌ Theme',
    hudPeaceNext: '✌ Next photo',
    hudSearching: 'Show your hand to the camera',
    hudNoHand: 'No hand detected · move closer, face the camera, add light',
    hudLoading: 'Loading gesture model…',
    hudModelError: 'Model unavailable · tap "Enable gestures" to retry',
    toastVideoLoaded: 'Video is on the tree — click to pause or play',
    toastVideoPending: 'Video loaded — click the scene to play',
    toastNeedPhotos: 'Add a few photos first',
    toastTheme: (n) => `Theme: ${n}`,
    toastMusicOn: (n) => `♪ ${n}`,
    toastMusicOff: 'Music paused',
    toastAudioError: 'Could not load this track, try another',
  },
};

const STORE_KEY = 'mct-lang';
let lang = 'zh';
try {
  const saved = localStorage.getItem(STORE_KEY);
  lang = saved === 'zh' || saved === 'en'
    ? saved
    : (/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
} catch (e) { /* storage blocked: fall back to default */ }

export function getLang() { return lang; }

/** Translate a key. Values may be strings or functions (for interpolation). */
export function t(key, ...args) {
  const v = DICT[lang][key];
  if (v == null) return key;
  return typeof v === 'function' ? v(...args) : v;
}

export function themeName(theme) { return theme.name[lang]; }
export function trackName(track) { return track.name[lang] || track.name.en; }

/** Apply all data-i18n nodes plus a few attribute-based strings. */
export function applyI18n() {
  document.documentElement.lang = DICT[lang].htmlLang;
  document.title = t('pageTitle');
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    const v = t(key);
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll('[data-i18n-alt]').forEach((el) => {
    el.alt = t(el.dataset.i18nAlt);
  });
  const sw = document.getElementById('langBtn');
  if (sw) {
    sw.textContent = t('langSwitch');
    sw.title = t('langSwitchTitle');
  }
}

export function toggleLang() {
  lang = lang === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem(STORE_KEY, lang); } catch (e) { /* ignore */ }
  applyI18n();
  window.dispatchEvent(new CustomEvent('mct:langchange', { detail: { lang } }));
  return lang;
}

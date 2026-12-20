// ---------------------------------------------------------------------------
// Background music — public-domain / no-attribution tracks, hosted locally
// ---------------------------------------------------------------------------
import { t, trackName, getLang } from './i18n.js';

export const TRACKS = [
  {
    id: 'carol',
    name: { zh: '钟声颂歌', en: 'Carol of the Bells' },
    file: 'assets/carol-of-the-bells.mp3',
    credit: 'Carol of the Bells · Michel Rondeau / Orange Free Sounds · Public Domain',
  },
  {
    id: 'wewish',
    name: { zh: '祝你圣诞快乐', en: 'We Wish You a Merry Christmas' },
    file: 'assets/we-wish-you-a-merry-christmas.mp3',
    credit: 'We Wish You a Merry Christmas · United States Marine Band · Public Domain / free to use without attribution',
  },
  {
    id: 'jingle',
    name: { zh: '铃儿响叮当', en: 'Jingle Bells' },
    file: 'assets/jingle-bells.mp3',
    credit: 'Jingle Bells · Mystery Mammal (via Chosic) · free for commercial use without attribution',
  },
  {
    id: 'inn',
    name: { zh: '客栈无空房', en: 'No Room at the Inn' },
    file: 'assets/no-room-at-the-inn.mp3',
    credit: 'No Room at the Inn · TRG Banks (via Chosic) · free for commercial use without attribution',
  },
];

const $ = (id) => document.getElementById(id);
const audio = $('bgm');
const musicBtn = $('musicBtn');
const trackList = $('trackList');
const volumeEl = $('volume');
const nowPlaying = $('nowPlaying');
let current = 0;
let playing = false;

function toastFn() {
  return window.__mctToast || (() => {});
}

function renderTracks() {
  trackList.innerHTML = '';
  TRACKS.forEach((tr, i) => {
    const b = document.createElement('button');
    b.className = 'track' + (i === current ? ' on' : '');
    b.innerHTML = `<span class="tk-ico">${i === current && playing ? '♫' : '♪'}</span><span></span>`;
    b.lastElementChild.textContent = trackName(tr);
    b.title = tr.credit;
    b.addEventListener('click', () => select(i, true));
    trackList.appendChild(b);
  });
}

function updateUI() {
  musicBtn.classList.toggle('on', playing);
  musicBtn.classList.toggle('spinning', playing);
  musicBtn.title = playing ? TRACKS[current].credit : (getLang() === 'zh' ? '开启背景音乐' : 'Play music');
  nowPlaying.textContent = playing ? `♪ ${trackName(TRACKS[current])}` : '';
  renderTracks();
}

function select(i, autoplay = false) {
  current = (i + TRACKS.length) % TRACKS.length;
  audio.src = TRACKS[current].file;
  audio.load();
  if (autoplay || playing) play();
  else updateUI();
}

async function play() {
  try {
    if (!audio.src) { audio.src = TRACKS[current].file; audio.load(); }
    await audio.play();
    playing = true;
    updateUI();
    toastFn()(t('toastMusicOn', trackName(TRACKS[current])));
  } catch (e) {
    playing = false;
    updateUI();
    toastFn()(t('toastAudioError'));
  }
}

function pause() {
  audio.pause();
  playing = false;
  updateUI();
  toastFn()(t('toastMusicOff'));
}

function toggle() { playing ? pause() : play(); }
function next() { select(current + 1, playing); }

export function initAudio() {
  audio.volume = Number(volumeEl.value) / 100;
  volumeEl.addEventListener('input', () => { audio.volume = Number(volumeEl.value) / 100; });
  musicBtn.addEventListener('click', toggle);
  audio.addEventListener('ended', next);
  audio.addEventListener('error', () => { playing = false; updateUI(); });
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'm' && !e.repeat) { e.preventDefault(); toggle(); }
  });
  window.addEventListener('mct:langchange', () => updateUI());
  renderTracks();
  updateUI();
}

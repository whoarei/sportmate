import {icon} from './icons.mjs';
import {JumpDetector,bodySample} from './detector.mjs';

const el = id => document.getElementById(id);
document.querySelectorAll('[data-icon]').forEach(node => {node.innerHTML = icon(node.dataset.icon);});
const camera = el('camera');
const lens = el('lens');
const workout = el('workout');
const result = el('result');
const prefix = 'ropestudio.v1.session.';
const audioKey = 'ropestudio.v1.voice';
const today = new Date();
const locale = (date, options) => new Intl.DateTimeFormat('zh-CN',options).format(date);
el('today').innerHTML = icon('calendar') + locale(today,{month:'long',day:'numeric'}) + '<span class="weekday">'+locale(today,{weekday:'long'})+'</span>';
el('guideOpen').onclick = () => el('guide').showModal();
document.querySelectorAll('[data-close]').forEach(btn => {btn.onclick = () => el(btn.dataset.close).close();});

let sound = true;
try { sound = localStorage.getItem(audioKey) !== 'off'; } catch {}
const landingCue = el('landingCue');
let cueRequest = 0;
let cueBlocked = false;
function showSound() {
  el('sound').setAttribute('aria-checked',String(sound));
  el('soundLabel').textContent = sound ? '试听' : '开启声音';
}
function clearCue() {
  cueRequest++;
  landingCue.pause();
  cueBlocked = false;
  el('soundError').hidden = true;
}
function playCue(fromTap = false) {
  if (!sound || (cueBlocked && !fromTap)) return;
  const request = ++cueRequest;
  function blocked() {
    if (request !== cueRequest) return;
    cueBlocked = true;
    el('soundError').hidden = false;
  }
  try {
    // Reuse the element unlocked by the start tap for subsequent landings on mobile.
    landingCue.currentTime = 0;
    const playing = landingCue.play();
    playing?.then(() => {
      if (request !== cueRequest) return;
      cueBlocked = false;
      el('soundError').hidden = true;
    }, blocked);
  } catch { blocked(); }
}
function saveSound(enabled) {
  sound = enabled;
  try { localStorage.setItem(audioKey,sound?'on':'off'); } catch {}
  showSound();
}
showSound();
el('sound').onclick = () => {
  saveSound(!sound);
  if (!sound) clearCue();
};
el('trySound').onclick = () => {
  if (!sound) saveSound(true);
  playCue(true);
};
function speak(message) {
  if (!sound || !window.speechSynthesis) return;
  const speech = new SpeechSynthesisUtterance(message);
  speech.lang = 'zh-CN';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}
function records() {
  const rows = [];
  try {
    for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
      try {
        const row = JSON.parse(localStorage.getItem(key));
        if (Number.isInteger(row?.count) && row.count >= 0 && row.count <= 9999 && Number.isFinite(new Date(row.date).getTime())) rows.push(row);
      } catch {}
    }
  } catch {}
  return rows.sort((a,b) => b.date - a.date);
}
function list(rows) {
  if (!rows.length) return '<div class="empty"><div class="empty-icon">'+icon('clipboard')+'</div><b>暂无训练记录</b><p>完成第一组跳绳后，成绩会显示在这里。</p></div>';
  return rows.map(row => '<div class="record"><div class="stat-icon green">'+icon('activity')+'</div><div class="record-text"><b>60 秒跳绳</b><span>'+locale(new Date(row.date),{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</span></div><strong>'+row.count+' <small>次</small></strong></div>').join('');
}
function render() {
  const rows = records();
  el('total').textContent = rows.reduce((sum,r)=>sum+r.count,0).toLocaleString();
  el('sessions').textContent = rows.length;
  el('best').textContent = rows.reduce((n,r)=>Math.max(n,r.count),0);
  el('recent').innerHTML = list(rows.slice(0,3));
  el('historyList').innerHTML = list(rows);
  el('historyCount').textContent = '共 '+rows.length+' 组';
  const history = location.hash === '#history';
  el('historyPage').hidden = !history;
  el('trainingPage').hidden = history;
  el('pageTitle').textContent = history?'训练记录':'跳绳训练台';
  el('pageKicker').textContent = history?'SESSION HISTORY':'TRAINING STUDIO';
  el(history?'historyNav':'trainNav').setAttribute('aria-current','page');
  el(history?'trainNav':'historyNav').removeAttribute('aria-current');
}
render();
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
window.addEventListener('storage',e=>{
  if (e.key === audioKey) {
    sound = e.newValue !== 'off';
    if (!sound) { clearCue(); window.speechSynthesis?.cancel(); }
    showSound();
  }
  render();
});

let current = null;
let finished = null;
function status(text) {
  if (el('status').textContent !== text) el('status').textContent = text;
}
function release() {
  const run = current;
  current = null;
  clearCue();
  if (!run) return;
  cancelAnimationFrame(run.frame);
  clearInterval(run.clock);
  run.stream?.getTracks().forEach(track=>track.stop());
  camera.srcObject = null;
  run.model?.close();
  run.wake?.release().catch(()=>{});
  window.speechSynthesis?.cancel();
}
function errorMessage(error) {
  if (error.name === 'OverconstrainedError' || (error.name === 'NotFoundError' && lens.value !== 'auto')) {
    return '这个镜头暂不可用，请在「镜头」中选择自动或其他摄像头。';
  }
  if (error.name === 'NotAllowedError') return '摄像头权限未开启。请在浏览器的网站设置中允许摄像头，再重试。';
  if (error.name === 'NotFoundError') return '未找到摄像头。请用带摄像头的手机打开本页，再开始训练。';
  if (error.name === 'NotReadableError') return '摄像头正被占用或暂时不可用。请关闭其他相机应用后重试。';
  return '摄像头或识别模型未能启动。请用新版 Safari 或 Chrome 打开，检查网络后重试。';
}
function fail(message) {
  release();
  el('lensControl').hidden = false;
  lens.disabled = false;
  el('countdown').textContent = '';
  status(message);
  el('retry').hidden = false;
  el('exitWorkout').textContent = '返回训练台';
}
function finish(run) {
  if (current !== run) return;
  finished = {key:prefix+crypto.randomUUID(),date:Date.now(),count:run.count};
  release();
  workout.close();
  el('finalCount').value = finished.count;
  el('resultError').textContent = '';
  result.showModal();
  speak('训练完成，共'+finished.count+'次');
}
function tick(run) {
  if (current !== run || !run.end) return;
  const remaining = Math.max(0,Math.ceil((run.end - performance.now())/1000));
  el('time').textContent = remaining+'s';
  if (!remaining) finish(run);
}
function beginRound(run, now) {
  run.phase = 'active';
  el('lensControl').hidden = true;
  run.end = now+60000;
  run.detector.takeoff = null;
  el('countdown').textContent = '';
  el('exitWorkout').textContent = '退出本组训练';
  status('训练中 · 保持双脚并跳');
  speak('开始');
  run.clock = setInterval(()=>tick(run),150);
}
function frame(run) {
  if (current !== run) return;
  const now = performance.now();
  if (run.end && now >= run.end) { finish(run); return; }
  if (camera.readyState >= 2 && camera.currentTime !== run.videoTime) {
    run.videoTime = camera.currentTime;
    run.lastVideo = now;
    try {
      const pose = run.model.detectForVideo(camera,now);
      const sample = bodySample(pose.landmarks[0]);
      const landed = run.detector.update(sample,now);
      if (run.phase === 'active') {
        status(run.detector.ready?'训练中 · 保持双脚并跳':(sample?'请站稳片刻，恢复计数':'全身入镜后可恢复计数，计时继续'));
        if (landed) {
          el('count').textContent = ++run.count;
          playCue();
          if (run.count % 10 === 0) speak(String(run.count));
        }
      } else if (!run.detector.ready) {
        run.startAt = 0;
        el('countdown').textContent = '';
        status(sample?'已入镜，请站稳片刻':'向后退，让头部和双脚完全入镜');
      } else {
        if (!run.startAt) run.startAt = now + 3000;
        const seconds = Math.ceil((run.startAt-now)/1000);
        if (seconds <= 0) beginRound(run,now);
        else {
          if (el('countdown').textContent !== String(seconds)) speak(String(seconds));
          el('countdown').textContent = seconds;
          status('准备起跳');
        }
      }
    } catch { fail('动作识别中断，请重新连接摄像头。'); return; }
  } else if (now - run.lastVideo > 4000) {
    fail('摄像头画面已中断。请检查摄像头后重新开始。');
    return;
  }
  run.frame = requestAnimationFrame(()=>frame(run));
}
async function configureLens(run, track, choice) {
  const settings = track.getSettings?.() ?? {};
  camera.dataset.facing = settings.facingMode ?? (choice === 'user' ? 'user' : '');
  // Some logical cameras expose their widest view through zoom rather than a device ID.
  try {
    const minimum = track.getCapabilities?.().zoom?.min;
    if (Number.isFinite(minimum) && minimum > 0 && minimum < (settings.zoom ?? Infinity)) {
      await track.applyConstraints({...track.getConstraints?.(), advanced: [{zoom: minimum}]});
    }
  } catch { /* Camera controls vary even among lenses on the same phone. */ }
  if (current !== run) return;
  let devices;
  try {
    devices = await navigator.mediaDevices.enumerateDevices();
  } catch { return; }
  if (current !== run) return;
  const cameras = devices.filter(d => d.kind === 'videoinput' && d.deviceId);
  const options = cameras.map((d, i) => new Option(d.label || '摄像头 ' + (i+1), 'id:' + d.deviceId));
  el('deviceOptions').replaceChildren(...options);
  const active = cameras.find(d => d.deviceId === settings.deviceId);
  lens.value = active ? 'id:' + active.deviceId : choice;
  if (lens.selectedIndex < 0) lens.value = 'auto';
}

async function start() {
  release();
  const run = {phase:'setup', count:0, detector:new JumpDetector(), videoTime:-1, startAt:0};
  current = run;
  if (!workout.open) workout.showModal();
  el('lensControl').hidden = false;
  const choice = lens.value;
  lens.disabled = true;
  el('retry').hidden = true;
  el('countdown').textContent = '';
  el('count').textContent = '0';
  el('time').textContent = '60s';
  el('exitWorkout').textContent = '取消训练';
  status('请允许访问摄像头');
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
    fail('当前环境无法访问摄像头。请用手机 Safari 或 Chrome 通过 HTTPS 打开本页。');
    return;
  }
  playCue(true);
  speak('请将头部和双脚置于画面内');
  try {
    const video = {width: {ideal: 640}, frameRate: {ideal: 30}, resizeMode: {ideal: 'none'}};
    if (choice.startsWith('id:')) video.deviceId = {exact: choice.slice(3)};
    else video.facingMode = choice === 'auto' ? {ideal: 'user'} : {exact: choice};
    const stream = await navigator.mediaDevices.getUserMedia({video, audio: false});
    if (current !== run) {stream.getTracks().forEach(t=>t.stop());return;}
    run.stream = stream;
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended',()=>{if(current===run) fail('摄像头已断开，请重新连接。');});
    camera.srcObject = stream;
    await camera.play();
    if (current !== run) return;
    await configureLens(run, track, choice);
    if (current !== run) return;
    lens.disabled = false;
    status('正在加载本机动作识别模型…');
    const {FilesetResolver,PoseLandmarker} = await import('./lib/vision.mjs');
    if (current !== run) return;
    const fileset = await FilesetResolver.forVisionTasks(new URL('./lib/wasm',import.meta.url).href);
    if (current !== run) return;
    const model = await PoseLandmarker.createFromOptions(fileset,{
      baseOptions:{modelAssetPath:new URL('./lib/pose.task',import.meta.url).href,delegate:'CPU'},
      runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:0.55,minTrackingConfidence:0.55
    });
    if (current !== run) {model.close();return;}
    run.model = model;
    navigator.wakeLock?.request('screen').then(lock=>{if(current===run) run.wake=lock;else lock.release().catch(()=>{});}).catch(()=>{});
    run.lastVideo = performance.now();
    frame(run);
  } catch(error) { if (current === run) fail(errorMessage(error)); }
}
function exitWorkout() {
  if (current?.phase === 'active' && !window.confirm('退出后将放弃本组成绩。确定退出？')) return;
  release();
  workout.close();
}
lens.onchange = () => { if (workout.open && current?.phase !== 'active') start(); };
el('start').onclick = start;
el('retry').onclick = start;
el('exitWorkout').onclick = exitWorkout;
workout.addEventListener('cancel',e=>{e.preventDefault();exitWorkout();});
document.addEventListener('visibilitychange',()=>{if (document.hidden && current) fail('训练因切到后台已中断。回到页面后可重新开始。');});
window.addEventListener('pagehide',()=>{if(current) fail('训练已中断，请重新开始。');});
result.addEventListener('cancel',e=>e.preventDefault());
el('discard').onclick = () => {if (window.confirm('放弃保存本组成绩？')) {finished=null;result.close();}};
el('save').onclick = () => {
  if (!finished) return;
  const count = el('finalCount').valueAsNumber;
  if (!Number.isInteger(count) || count < 0 || count > 9999) {
    el('resultError').textContent = '请输入 0 到 9999 之间的整数。';
    el('finalCount').focus();
    return;
  }
  try {
    localStorage.setItem(finished.key,JSON.stringify({date:finished.date,count}));
  } catch {
    el('resultError').textContent = '本机存储不可用，成绩尚未保存。';
    return;
  }
  finished = null;
  result.close();
  render();
};

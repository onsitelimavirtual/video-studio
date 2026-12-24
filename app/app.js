"use strict";
/*
 * Studio VideoAula V10.4 — Lotes 1 (segurança), 2 (voz), 3 (vídeo com voz) e 4 (produto)
 * © Nailson Rodrigues de Lima
 *
 * ALLOWED_ORIGINS: domínios autorizados a incorporar o professor virtual
 * via iframe/postMessage, além da própria origem (sempre permitida).
 * Adicione aqui o domínio de cada site cliente, no formato
 * "https://dominio-do-cliente" (sem caminho, sem barra no final).
 */
const ALLOWED_ORIGINS = [
  "https://avi-edi.limavirtual.com.br",
  "https://tecnologia.limavirtual.com.br",
  "https://onsitelimavirtual.github.io"
];
const VERSION = "10.4.4";
const LIMITS = {
  textMin: 20,
  textMax: 20000,
  titleMax: 120,
  teacherNameMax: 60,
  scenesMax: 60,
  photoBytesMax: 2 * 1024 * 1024,
  avatarDataMax: 3000000,
  rateMin: 0.7,
  rateMax: 1.4,
  projectFileMax: 3 * 1024 * 1024,
  photoSaveMax: 1500000
};
const PROJECT_KEY = "studio-videoaula:projeto:v1";
const MODES = ["didatico", "academico", "concurso", "executivo", "dinamico"];

const $ = s => document.querySelector(s);
const el = {
  launch: $("#launch"), launch2: $("#launch2"),
  presets: [...document.querySelectorAll(".preset")],
  photo: $("#photoInput"), photoStatus: $("#photoStatus"),
  avatarImg: $("#avatarImg"), avatarSymbol: $("#avatarSymbol"),
  teacherName: $("#teacherName"), teacherMode: $("#teacherMode"), rate: $("#rate"),
  lessonTitle: $("#lessonTitle"), content: $("#contentText"), contentStatus: $("#contentStatus"),
  generate: $("#generate"), board: $("#board"),
  stage: $("#stage"), stageTitle: $("#stageTitle"), stageBody: $("#stageBody"),
  stageAvatar: $("#stageAvatar"), stageSymbol: $("#stageSymbol"),
  stageTeacherName: $("#stageTeacherName"), stageMode: $("#stageMode"),
  prev: $("#prev"), next: $("#next"), speak: $("#speak"), pause: $("#pause"),
  resume: $("#resume"), repeat: $("#repeat"), stop: $("#stop"), auto: $("#autoAdvance"),
  canvas: $("#videoCanvas"), renderVideo: $("#renderVideo"), stopVideo: $("#stopVideo"),
  videoStatus: $("#videoStatus"), sceneSeconds: $("#sceneSeconds"),
  integration: $("#integrationCode"), copy: $("#copyCode"),
  overlay: $("#overlay"), overlayStage: $("#overlayStage"),
  overlayTitle: $("#overlayTitle"), overlayBody: $("#overlayBody"),
  overlayAvatar: $("#overlayAvatar"), overlaySymbol: $("#overlaySymbol"),
  overlayTeacherName: $("#overlayTeacherName"), overlayMode: $("#overlayMode"),
  overlayPrev: $("#overlayPrev"), overlayNext: $("#overlayNext"),
  overlaySpeak: $("#overlaySpeak"), overlayPause: $("#overlayPause"),
  overlayResume: $("#overlayResume"), overlayRepeat: $("#overlayRepeat"),
  overlayStop: $("#overlayStop"), closeOverlay: $("#closeOverlay"),
  embedWaiting: $("#embedWaiting"),
  voiceSelect: $("#voiceSelect"), overlayVoice: $("#overlayVoice"), voiceStatus: $("#voiceStatus"), testVoice: $("#testVoice"),
  saveProject: $("#saveProject"), exportProject: $("#exportProject"),
  importProject: $("#importProject"), importFile: $("#importFile"),
  clearProject: $("#clearProject"), projectStatus: $("#projectStatus"),
  sceneIndicator: $("#sceneIndicator"), sceneProgress: $("#sceneProgress"),
  overlaySceneIndicator: $("#overlaySceneIndicator"),
  overlaySceneProgress: $("#overlaySceneProgress"),
  copyrightText: $("#copyrightText"),
  videoProgressWrap: $("#videoProgressWrap"), videoProgress: $("#videoProgress"),
  videoProgressText: $("#videoProgressText"),
  videoPreview: $("#videoPreview"), videoDownload: $("#videoDownload")
};

const isEmbed = new URLSearchParams(window.location.search).get("embed") === "1";
if (isEmbed) document.body.classList.add("embed");

let avatarData = "", symbol = "👨‍🏫", scenes = [], current = 0, videoStop = false;
let rateOverride = null, scenesTruncated = false;
let selectedVoiceURI = "";
const playback = { state: "idle", overlay: false, runId: 0 };
const persistenceEnabled = !isEmbed && window.parent === window;
let saveTimer = null;
const sceneAudio = new Map(); // índice da cena -> {blob, url, duration, name}
let recording = null; // {index, recorder, stream, chunks}
let avatarImage = null, avatarImageReady = false;
let currentAudioSource = null, lastVideoUrl = "";

const clean = s => String(s || "").replace(/\s+/g, " ").trim();
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const modeLabel = v => ({didatico:"Didático",academico:"Acadêmico",concurso:"Concurso",executivo:"Executivo",dinamico:"Dinâmico"})[v] || v;
const clampRate = r => Math.min(LIMITS.rateMax, Math.max(LIMITS.rateMin, Number(r) || 1));
const currentRate = () => rateOverride !== null ? rateOverride : clampRate(el.rate.value);

function applyRate(rate) {
  const value = clampRate(rate);
  const option = [...el.rate.options].find(o => Math.abs(Number(o.value) - value) < 0.001);
  if (option) { el.rate.value = option.value; rateOverride = null; }
  else { rateOverride = value; }
}

function loadAvatarImage() {
  avatarImage = null;
  avatarImageReady = false;
  if (!avatarData) return;
  const img = new Image();
  if (!avatarData.startsWith("data:")) img.crossOrigin = "anonymous";
  img.onload = () => { avatarImage = img; avatarImageReady = true; drawVideoFrame(current, 0); };
  img.onerror = () => { avatarImage = null; avatarImageReady = false; };
  img.src = avatarData;
}
function syncTeacher() {
  if (typeof populateVoices === "function" && el.voiceSelect) populateVoices();
  [el.avatarSymbol, el.stageSymbol, el.overlaySymbol].forEach(x => {
    x.textContent = symbol;
    x.classList.toggle("hidden", !!avatarData);
  });
  [el.avatarImg, el.stageAvatar, el.overlayAvatar].forEach(img => {
    img.classList.toggle("hidden", !avatarData);
    if (avatarData) img.src = avatarData;
  });
  [el.stageTeacherName, el.overlayTeacherName].forEach(x =>
    x.textContent = el.teacherName.value.slice(0, LIMITS.teacherNameMax) || "Professor Virtual");
  [el.stageMode, el.overlayMode].forEach(x => x.textContent = modeLabel(el.teacherMode.value));
}

function intro() {
  return {
    didatico: "Vou explicar este conteúdo passo a passo, com linguagem clara.",
    academico: "Vamos organizar os conceitos com precisão e sequência lógica.",
    concurso: "Vamos destacar os pontos mais relevantes para compreensão e revisão.",
    executivo: "Vou apresentar os pontos centrais de forma objetiva.",
    dinamico: "Vamos direto ao tema, com ritmo e conexões práticas."
  }[el.teacherMode.value] || "Vamos começar.";
}

function validateContent(focus = true) {
  const text = clean(el.content.value);
  if (text.length < LIMITS.textMin) {
    el.contentStatus.textContent = "Cole um conteúdo didático com pelo menos " + LIMITS.textMin +
      " caracteres para gerar a aula. O texto de exemplo não é narrado como aula.";
    if (focus && !isEmbed) el.content.focus();
    return false;
  }
  if (el.content.value.length > LIMITS.textMax) {
    el.contentStatus.textContent = "O conteúdo passou do limite de " + LIMITS.textMax.toLocaleString("pt-BR") + " caracteres.";
    return false;
  }
  el.contentStatus.textContent = "";
  return true;
}

function build(text) {
  const ss = (clean(text).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [])
    .map(x => x.trim()).filter(x => x.length > 18);
  const chunks = [];
  for (let i = 0; i < ss.length; i += 3) chunks.push(ss.slice(i, i + 3).join(" "));
  const out = [{
    title: (el.lessonTitle.value || "Aula").slice(0, LIMITS.titleMax),
    body: intro() + " " + (chunks[0] || clean(text).slice(0, 500)),
    type: "abertura"
  }];
  chunks.slice(1).forEach((c, i) => out.push({
    title: i % 3 === 1 ? "Exemplo e aplicação" : "Parte " + (i + 2),
    body: c.slice(0, 700),
    type: i % 3 === 1 ? "exemplo" : "explicação"
  }));
  out.push(
    { title: "Síntese", body: "Agora vamos reunir as ideias principais apresentadas ao longo da aula.", type: "síntese" },
    { title: "Revisão final", body: "Revise os conceitos principais e tente explicá-los com suas próprias palavras.", type: "fechamento" }
  );
  scenesTruncated = out.length > LIMITS.scenesMax;
  return out.slice(0, LIMITS.scenesMax);
}

function render() {
  el.board.innerHTML = "";
  scenes.forEach((s, i) => {
    const d = document.createElement("div");
    d.className = "scene";
    d.innerHTML = '<div class="sceneHead"><b>' + (i + 1) + ". " + esc(s.title) +
      '</b><span class="tag">' + esc(s.type) + "</span></div>" +
      '<textarea maxlength="2000" aria-label="Texto da cena ' + (i + 1) + '">' +
      esc(s.body) + "</textarea>";
    d.querySelector("textarea").oninput = x => {
      s.body = x.target.value;
      if (i === current) show(i, false);
      scheduleSave();
    };
    const audioRow = document.createElement("div");
    audioRow.className = "sceneAudio";
    const audio = sceneAudio.get(i);
    const info = document.createElement("span");
    info.className = "small";
    info.textContent = audio
      ? "🎙️ Voz da cena: " + audio.duration.toFixed(1).replace(".", ",") + " s" +
        (audio.name ? " (" + audio.name + ")" : "")
      : "Sem voz nesta cena (entra muda no vídeo).";
    const recordBtn = document.createElement("button");
    recordBtn.type = "button";
    recordBtn.className = "secondary";
    recordBtn.textContent = recording && recording.index === i ? "⏹ Parar gravação" : "🎙️ Gravar voz";
    recordBtn.onclick = ev => { ev.stopPropagation(); toggleRecording(i); };
    const importBtn = document.createElement("button");
    importBtn.type = "button";
    importBtn.className = "secondary";
    importBtn.textContent = "Importar áudio";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "audio/*";
    fileInput.className = "hidden";
    fileInput.setAttribute("aria-label", "Áudio da cena " + (i + 1));
    importBtn.onclick = ev => { ev.stopPropagation(); fileInput.click(); };
    fileInput.onchange = () => {
      if (fileInput.files[0]) setSceneAudio(i, fileInput.files[0], fileInput.files[0].name);
    };
    audioRow.append(info, recordBtn, importBtn, fileInput);
    if (audio) {
      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "ghost";
      playBtn.textContent = "▶ Ouvir";
      playBtn.onclick = ev => { ev.stopPropagation(); new Audio(audio.url).play(); };
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "ghost";
      removeBtn.textContent = "Remover";
      removeBtn.onclick = ev => {
        ev.stopPropagation();
        URL.revokeObjectURL(audio.url);
        sceneAudio.delete(i);
        render();
      };
      audioRow.append(playBtn, removeBtn);
    }
    d.appendChild(audioRow);
    d.onclick = () => show(i, false);
    el.board.appendChild(d);
  });
  if (scenesTruncated) {
    el.contentStatus.textContent = "Conteúdo muito longo: a aula foi limitada a " + LIMITS.scenesMax + " cenas.";
  }
  show(current, false);
  drawVideoFrame(current, 0);
}

function updateSceneIndicator() {
  const text = scenes.length
    ? "Cena " + (current + 1) + " de " + scenes.length + " • " + scenes[current].title
    : "";
  const pct = scenes.length ? Math.round(((current + 1) / scenes.length) * 100) : 0;
  el.sceneIndicator.textContent = text;
  el.overlaySceneIndicator.textContent = text;
  el.sceneProgress.style.width = pct + "%";
  el.overlaySceneProgress.style.width = pct + "%";
}

function show(i, overlay = false) {
  if (!scenes.length) return;
  current = Math.max(0, Math.min(i, scenes.length - 1));
  const s = scenes[current];
  if (overlay) {
    el.overlayTitle.textContent = s.title;
    el.overlayBody.textContent = s.body;
  } else {
    el.stageTitle.textContent = s.title;
    el.stageBody.textContent = s.body;
  }
  updateSceneIndicator();
}

/* Voz: escolha pt-BR, falas fatiadas e estado de reprodução sincronizado */
function availableVoices() {
  try { return speechSynthesis.getVoices() || []; } catch (e) { return []; }
}
function teacherGender() {
  const name = (el.teacherName.value || "").toLowerCase();
  if (/professora|marina|maria|ana|julia|júlia|fernanda|carla|paula|luciana/.test(name) ||
      symbol.includes("👩")) return "female";
  if (/professor|carlos|lucas|joão|joao|pedro|paulo|ricardo|felipe|bruno/.test(name) ||
      symbol.includes("👨")) return "male";
  return null;
}
function voiceGender(name) {
  if (/francisca|luciana|camila|vitória|vitoria|joana|maria|fernanda|raquel|inês|ines|helena|google português|google portugues/.test(name)) return "female";
  if (/antonio|antônio|felipe|daniel|ricardo|jorge|paulo|bruno|thiago|carlos/.test(name)) return "male";
  return null;
}
function voiceScore(v) {
  const lang = (v.lang || "").toLowerCase().replace("_", "-");
  const name = (v.name || "").toLowerCase();
  let score = lang === "pt-br" ? 0 : lang.startsWith("pt") ? 100 : 200;
  if (/natural|neural|premium|enhanced|wavenet/.test(name)) score -= 45;
  if (/francisca|antonio|antônio/.test(name)) score -= 40;
  if (name.includes("google")) score -= 35;
  if (/luciana|camila|vitória|vitoria|felipe|joana/.test(name)) score -= 25;
  if (name.includes("microsoft")) score -= 15;
  if (!v.localService) score -= 15;
  if (v.default) score -= 5;
  if (/compact|eloquence|espeak|robot/.test(name)) score += 50;
  const wanted = teacherGender(), gender = voiceGender(name);
  if (wanted && gender === wanted) score -= 30;
  if (wanted && gender && gender !== wanted) score += 45;
  return score;
}
function populateVoices() {
  const voices = availableVoices().slice().sort((a, b) => voiceScore(a) - voiceScore(b));
  const currentValue = el.voiceSelect.value || selectedVoiceURI;
  el.voiceSelect.innerHTML = '<option value="">Automática (melhor voz em português)</option>';
  if (el.overlayVoice) {
    el.overlayVoice.innerHTML = '<option value="">Automática (melhor voz em português)</option>';
  }
  voices.forEach(v => {
    const label = v.name + " (" + v.lang + ")" + (v.localService ? "" : " • online");
    const o = document.createElement("option");
    o.value = v.voiceURI;
    o.textContent = label;
    el.voiceSelect.appendChild(o);
    if (el.overlayVoice) {
      const o2 = document.createElement("option");
      o2.value = v.voiceURI;
      o2.textContent = label;
      el.overlayVoice.appendChild(o2);
    }
  });
  if (currentValue && voices.some(v => v.voiceURI === currentValue)) {
    el.voiceSelect.value = currentValue;
    if (el.overlayVoice) el.overlayVoice.value = currentValue;
  }
  updateVoiceStatus();
}
function voiceProfile() {
  const name = (el.teacherName.value || "").toLowerCase();
  if (name.includes("carlos")) return { label: "Carlos · tom grave", pitch: 0.78, rate: 0.95 };
  if (name.includes("lucas")) return { label: "Lucas · tom médio", pitch: 0.9, rate: 1.02 };
  if (name.includes("marina")) return { label: "Marina · tom suave", pitch: 1.08, rate: 0.98 };
  const gender = teacherGender();
  if (gender === "male") return { label: "Professor · tom grave", pitch: 0.82, rate: 0.97 };
  if (gender === "female") return { label: "Professora · tom suave", pitch: 1.06, rate: 0.98 };
  return { label: "Professor virtual", pitch: 1, rate: 1 };
}
function updateVoiceStatus() {
  if (!el.voiceStatus) return;
  const voice = pickVoice();
  el.voiceStatus.textContent = voice
    ? "Voz em uso: " + voice.name + " (" + voice.lang + ") · perfil " + voiceProfile().label + "."
    : "Nenhuma voz encontrada neste aparelho/navegador.";
}
function pickVoice() {
  const voices = availableVoices();
  if (!voices.length) return null;
  if (selectedVoiceURI) {
    const chosen = voices.find(v => v.voiceURI === selectedVoiceURI);
    if (chosen) return chosen;
  }
  return voices.slice().sort((a, b) => voiceScore(a) - voiceScore(b))[0] || null;
}
function splitSpeech(text) {
  const sentences = clean(text).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean(text)];
  const chunks = [];
  sentences.forEach(sentence => {
    let rest = sentence.trim();
    while (rest.length > 180) {
      let cut = Math.max(rest.lastIndexOf(", ", 180), rest.lastIndexOf("; ", 180),
                         rest.lastIndexOf(" ", 180));
      if (cut < 60) cut = 180;
      chunks.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) chunks.push(rest);
  });
  return chunks.filter(Boolean);
}
function updatePlaybackUI() {
  const speaking = playback.state === "speaking";
  const paused = playback.state === "paused";
  [el.pause, el.overlayPause].forEach(b => b.disabled = !speaking);
  [el.resume, el.overlayResume].forEach(b => b.disabled = !paused);
  [el.stop, el.overlayStop].forEach(b => b.disabled = !(speaking || paused));
  el.stage.classList.toggle("speaking", speaking && !playback.overlay);
  el.overlayStage.classList.toggle("speaking", speaking && playback.overlay);
}
function setPlayback(state, overlay) {
  playback.state = state;
  if (overlay !== undefined) playback.overlay = overlay;
  updatePlaybackUI();
}
function stopNarration() {
  playback.runId++;
  speechSynthesis.cancel();
  setPlayback("idle");
}
function pauseNarration() {
  if (playback.state !== "speaking") return;
  speechSynthesis.pause();
  setPlayback("paused");
}
function resumeNarration() {
  if (playback.state !== "paused") return;
  speechSynthesis.resume();
  setPlayback("speaking");
}
function speakChunks(chunks, index, runId, overlay, onDone) {
  if (runId !== playback.runId) return;
  if (index >= chunks.length) { onDone(); return; }
  const u = new SpeechSynthesisUtterance(chunks[index]);
  u.lang = "pt-BR";
  const profile = voiceProfile();
  u.rate = Math.min(LIMITS.rateMax, Math.max(LIMITS.rateMin, currentRate() * profile.rate));
  u.pitch = profile.pitch;
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.onend = () => speakChunks(chunks, index + 1, runId, overlay, onDone);
  u.onerror = ev => {
    if (runId !== playback.runId) return;
    if (ev && (ev.error === "canceled" || ev.error === "interrupted")) return;
    speakChunks(chunks, index + 1, runId, overlay, onDone);
  };
  speechSynthesis.speak(u);
}
function narrate(i = 0, overlay = false) {
  if (!scenes.length) {
    if (!validateContent()) return;
    scenes = build(el.content.value);
    render();
  }
  current = Math.max(0, Math.min(i, scenes.length - 1));
  show(current, overlay);
  const s = scenes[current];
  const runId = ++playback.runId;
  speechSynthesis.cancel();
  setPlayback("speaking", overlay);
  const chunks = splitSpeech(el.teacherName.value + ". " + s.title + ". " + s.body);
  speakChunks(chunks, 0, runId, overlay, () => {
    if (runId !== playback.runId) return;
    if (el.auto.checked && current < scenes.length - 1) {
      setTimeout(() => { if (runId === playback.runId) narrate(current + 1, overlay); }, 250);
    } else {
      setPlayback("idle");
    }
  });
}
function testVoice() {
  const runId = ++playback.runId;
  speechSynthesis.cancel();
  setPlayback("speaking", false);
  speakChunks(["Olá! Eu sou " + (el.teacherName.value || "o professor virtual") +
               " e vou apresentar a sua aula."], 0, runId, false,
    () => { if (runId === playback.runId) setPlayback("idle"); });
}

function openProfessor(autoplay = true) {
  if (!validateContent()) return false;
  scenes = build(el.content.value);
  current = 0;
  render();
  syncTeacher();
  el.embedWaiting.style.display = "none";
  el.overlay.classList.remove("hidden");
  show(0, true);
  el.closeOverlay.focus();
  if (autoplay) setTimeout(() => narrate(0, true), 180);
  return true;
}

function closeProfessor() {
  stopNarration();
  el.overlay.classList.add("hidden");
  if (isEmbed) el.embedWaiting.style.display = "";
}

function syncPresets() {
  el.presets.forEach(p => {
    const active = p.dataset.name === el.teacherName.value &&
                   p.dataset.mode === el.teacherMode.value && !avatarData;
    p.classList.toggle("active", active);
    p.setAttribute("aria-pressed", active ? "true" : "false");
  });
}
el.presets.forEach(p => p.onclick = () => {
  el.teacherName.value = p.dataset.name;
  el.teacherMode.value = p.dataset.mode;
  symbol = p.dataset.symbol;
  avatarData = "";
  selectedVoiceURI = "";
  el.voiceSelect.value = "";
  if (el.overlayVoice) el.overlayVoice.value = "";
  loadAvatarImage();
  syncTeacher();
  syncPresets();
  scheduleSave();
});

el.photo.onchange = () => {
  const f = el.photo.files[0];
  el.photoStatus.textContent = "";
  if (!f) return;
  if (!f.type.startsWith("image/")) {
    el.photoStatus.textContent = "Escolha um arquivo de imagem.";
    el.photo.value = "";
    return;
  }
  if (f.size > LIMITS.photoBytesMax) {
    el.photoStatus.textContent = "A foto passou de 2 MB. Escolha uma imagem menor.";
    el.photo.value = "";
    return;
  }
  const r = new FileReader();
  r.onload = () => { avatarData = r.result; loadAvatarImage(); syncTeacher(); syncPresets(); scheduleSave(); };
  r.onerror = () => { el.photoStatus.textContent = "Não foi possível ler essa imagem."; };
  r.readAsDataURL(f);
};

el.teacherName.oninput = () => { syncTeacher(); syncPresets(); scheduleSave(); };
el.teacherMode.onchange = () => { syncTeacher(); syncPresets(); scheduleSave(); };
el.rate.onchange = () => { rateOverride = null; scheduleSave(); };
el.voiceSelect.onchange = () => {
  selectedVoiceURI = el.voiceSelect.value;
  if (el.overlayVoice) el.overlayVoice.value = selectedVoiceURI;
  scheduleSave();
};
if (el.overlayVoice) el.overlayVoice.onchange = () => {
  selectedVoiceURI = el.overlayVoice.value;
  el.voiceSelect.value = selectedVoiceURI;
  scheduleSave();
};
el.testVoice.onclick = testVoice;
if ("speechSynthesis" in window) {
  populateVoices();
  speechSynthesis.onvoiceschanged = populateVoices;
  // Contorna a pausa espontânea de falas longas em alguns navegadores.
  setInterval(() => {
    if (playback.state === "speaking") speechSynthesis.resume();
  }, 10000);
}
el.content.oninput = scheduleSave;
el.lessonTitle.oninput = scheduleSave;
el.auto.onchange = scheduleSave;
el.sceneSeconds.onchange = scheduleSave;
el.generate.onclick = () => {
  if (!validateContent()) return;
  scenes = build(el.content.value);
  current = 0;
  render();
  scheduleSave();
};
el.launch.onclick = () => openProfessor(true);
el.launch2.onclick = () => openProfessor(true);
el.speak.onclick = () => narrate(current, false);
el.pause.onclick = pauseNarration;
el.resume.onclick = resumeNarration;
el.repeat.onclick = () => narrate(current, false);
el.stop.onclick = stopNarration;
function stepScene(delta, overlay) {
  const target = Math.max(0, Math.min(scenes.length - 1, current + delta));
  if (playback.state !== "idle" || overlay) narrate(target, overlay);
  else show(target, overlay);
}
el.prev.onclick = () => stepScene(-1, false);
el.next.onclick = () => stepScene(1, false);
el.closeOverlay.onclick = closeProfessor;
el.overlaySpeak.onclick = () => narrate(current, true);
el.overlayPause.onclick = pauseNarration;
el.overlayResume.onclick = resumeNarration;
el.overlayRepeat.onclick = () => narrate(current, true);
el.overlayStop.onclick = stopNarration;
el.overlayPrev.onclick = () => stepScene(-1, true);
el.overlayNext.onclick = () => stepScene(1, true);
document.addEventListener("keydown", e => {
  const overlayOpen = !el.overlay.classList.contains("hidden");
  if (e.key === "Escape" && overlayOpen) { closeProfessor(); return; }
  if (!overlayOpen) return;
  if (e.key === "ArrowRight") { e.preventDefault(); stepScene(1, true); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); stepScene(-1, true); }
  else if (e.key === "Tab") {
    const focusable = [...el.overlay.querySelectorAll("button:not([disabled])")];
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* Voz por cena: gravar no aparelho ou importar áudio pronto */
async function audioDuration(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const duration = await new Promise((resolve, reject) => {
      const a = new Audio();
      a.preload = "metadata";
      a.onloadedmetadata = () => resolve(a.duration);
      a.onerror = reject;
      a.src = url;
    });
    return isFinite(duration) && duration > 0 ? duration : 0;
  } catch (e) {
    return 0;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function setSceneAudio(index, blob, name = "") {
  if (!blob || !String(blob.type || "").startsWith("audio/")) {
    el.videoStatus.textContent = "Escolha um arquivo de áudio para a cena " + (index + 1) + ".";
    return;
  }
  const duration = await audioDuration(blob);
  if (!duration) {
    el.videoStatus.textContent = "Não foi possível ler a duração desse áudio.";
    return;
  }
  const old = sceneAudio.get(index);
  if (old) URL.revokeObjectURL(old.url);
  sceneAudio.set(index, { blob, url: URL.createObjectURL(blob), duration, name });
  el.videoStatus.textContent = "Voz da cena " + (index + 1) + " pronta (" +
    duration.toFixed(1).replace(".", ",") + " s).";
  render();
}
async function toggleRecording(index) {
  if (recording) {
    if (recording.index === index) recording.recorder.stop();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    el.videoStatus.textContent = "Este navegador não permite gravar áudio aqui. Importe um áudio pronto.";
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    el.videoStatus.textContent = "Permissão de microfone negada. Libere o microfone ou importe um áudio.";
    return;
  }
  const chunks = [];
  const recorder = new MediaRecorder(stream);
  recording = { index, recorder, stream, chunks };
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = async () => {
    stream.getTracks().forEach(tr => tr.stop());
    const type = recorder.mimeType || "audio/webm";
    recording = null;
    await setSceneAudio(index, new Blob(chunks, { type }), "gravado no aparelho");
  };
  recorder.start();
  el.videoStatus.textContent = "Gravando a voz da cena " + (index + 1) + "… toque em Parar gravação ao terminar.";
  render();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 8) {
  const words = text.split(/\s+/);
  let line = "", lines = [];
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > maxWidth && line) { lines.push(line); line = w; }
    else line = t;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((ln, i) => ctx.fillText(ln, x, y + i * lineHeight));
}

function drawVideoFrame(sceneIndex, t) {
  const c = el.canvas, ctx = c.getContext("2d");
  const s = scenes[sceneIndex] || { title: "Studio VideoAula V10.4.4", body: "Professor virtual" };
  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, "#0c2035");
  g.addColorStop(1, "#07101a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#101b2d";
  ctx.fillRect(60, 70, 900, 560);
  ctx.fillStyle = "#78efc8";
  ctx.font = "700 22px Arial";
  ctx.fillText("STUDIO VIDEOAULA", 100, 120);
  ctx.fillStyle = "#eef7ff";
  ctx.font = "700 48px Arial";
  wrapText(ctx, s.title, 100, 200, 780, 56, 3);
  ctx.fillStyle = "#c8d7e7";
  ctx.font = "28px Arial";
  wrapText(ctx, s.body, 100, 325, 760, 40, 7);
  const cx = 1100, cy = 440, r = 105 + Math.sin(t * 8) * 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#173653";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#62d9ff";
  ctx.stroke();
  if (avatarImageReady && avatarImage) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.clip();
    const side = Math.min(avatarImage.width, avatarImage.height);
    ctx.drawImage(avatarImage,
      (avatarImage.width - side) / 2, (avatarImage.height - side) / 2, side, side,
      cx - r + 4, cy - r + 4, (r - 4) * 2, (r - 4) * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = "#eef7ff";
    ctx.font = "76px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbol, cx, cy);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 25px Arial";
  ctx.fillText(el.teacherName.value || "Professor Virtual", 1100, 590);
  ctx.textAlign = "left";
  ctx.fillStyle = "#8295ad";
  ctx.font = "20px Arial";
  ctx.fillText(el.copyrightText.value.slice(0, 80) || "© Nailson Rodrigues de Lima", 70, 690);
}

function pickVideoMime() {
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm"
  ];
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
  return candidates.find(m => MediaRecorder.isTypeSupported(m)) || "";
}
async function generateVideo() {
  if (!scenes.length) {
    if (!validateContent()) return;
    scenes = build(el.content.value);
    render();
  }
  if (!el.canvas.captureStream || !window.MediaRecorder) {
    el.videoStatus.textContent = "Este navegador não oferece MediaRecorder/canvas.captureStream.";
    return;
  }
  stopNarration();
  const silentScenes = scenes.filter((s, i) => !sceneAudio.has(i)).length;
  const fallbackSeconds = Number(el.sceneSeconds.value);
  const durations = scenes.map((s, i) =>
    sceneAudio.has(i) ? Math.max(2, sceneAudio.get(i).duration + 0.4) : fallbackSeconds);
  const totalSeconds = durations.reduce((a, b) => a + b, 0);

  videoStop = false;
  el.renderVideo.disabled = true;
  el.stopVideo.disabled = false;
  el.videoProgressWrap.classList.remove("hidden");
  el.videoPreview.classList.add("hidden");
  el.videoDownload.classList.add("hidden");
  el.videoStatus.textContent = "Renderizando " + scenes.length + " cenas (" +
    Math.round(totalSeconds) + " s no total" +
    (silentScenes ? "; " + silentScenes + " sem voz" : "; todas com voz") + ")…";

  const canvasStream = el.canvas.captureStream(30);
  let audioCtx = null, mixedStream = canvasStream;
  if (sceneAudio.size) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const destination = audioCtx.createMediaStreamDestination();
      mixedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...destination.stream.getAudioTracks()
      ]);
      mixedStream._audioDestination = destination;
    } catch (e) {
      audioCtx = null;
      el.videoStatus.textContent = "Não foi possível preparar o áudio neste navegador; o vídeo sairá mudo.";
    }
  }
  const mime = pickVideoMime();
  let rec;
  try {
    rec = new MediaRecorder(mixedStream, mime ? { mimeType: mime } : undefined);
  } catch (e) {
    el.videoStatus.textContent = "Este navegador não consegue gravar vídeo a partir do canvas.";
    el.renderVideo.disabled = false;
    el.stopVideo.disabled = true;
    canvasStream.getTracks().forEach(tr => tr.stop());
    if (audioCtx) audioCtx.close();
    return;
  }
  const chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise(res => rec.onstop = res);
  rec.start(250);
  const startedAt = performance.now();
  let elapsedBefore = 0;
  for (let i = 0; i < scenes.length && !videoStop; i++) {
    show(i, false);
    if (audioCtx && sceneAudio.has(i)) {
      try {
        const buffer = await audioCtx.decodeAudioData(await sceneAudio.get(i).blob.arrayBuffer());
        const source = audioCtx.createBufferSource();
        source.buffer = buffer;
        source.connect(mixedStream._audioDestination);
        source.connect(audioCtx.destination);
        currentAudioSource = source;
        source.start();
      } catch (e) { /* cena entra muda se o áudio falhar */ }
    }
    const sceneStart = performance.now();
    while (!videoStop && (performance.now() - sceneStart) < durations[i] * 1000) {
      drawVideoFrame(i, (performance.now() - sceneStart) / 1000);
      const elapsed = elapsedBefore + (performance.now() - sceneStart) / 1000;
      const pct = Math.min(100, Math.round((elapsed / totalSeconds) * 100));
      el.videoProgress.style.width = pct + "%";
      el.videoProgressText.textContent = "Cena " + (i + 1) + " de " + scenes.length +
        " • " + pct + "% • faltam ~" + Math.max(0, Math.round(totalSeconds - elapsed)) + " s";
      await new Promise(r => setTimeout(r, 33));
    }
    if (currentAudioSource) {
      try { currentAudioSource.stop(); } catch (e) { /* já parou */ }
      currentAudioSource = null;
    }
    elapsedBefore += durations[i];
  }
  rec.stop();
  await done;
  canvasStream.getTracks().forEach(tr => tr.stop());
  if (audioCtx) audioCtx.close();
  el.videoProgress.style.width = "100%";
  el.videoProgressText.textContent = videoStop ? "Renderização interrompida." : "Vídeo pronto.";
  if (chunks.length) {
    const isMp4 = (rec.mimeType || mime).includes("mp4");
    const blob = new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" });
    if (lastVideoUrl) URL.revokeObjectURL(lastVideoUrl);
    lastVideoUrl = URL.createObjectURL(blob);
    const fileName = "studio-videoaula-v10-4-3." + (isMp4 ? "mp4" : "webm");
    el.videoPreview.src = lastVideoUrl;
    el.videoPreview.classList.remove("hidden");
    el.videoDownload.href = lastVideoUrl;
    el.videoDownload.download = fileName;
    el.videoDownload.textContent = "Baixar o vídeo gerado (" + fileName + ", " +
      (blob.size / 1024 / 1024).toFixed(1).replace(".", ",") + " MB)";
    el.videoDownload.classList.remove("hidden");
    el.videoDownload.click();
    el.videoStatus.textContent = (videoStop ? "Vídeo parcial gerado" : "Vídeo gerado") +
      " em " + (isMp4 ? "MP4" : "WebM") +
      (silentScenes ? ", com " + silentScenes + " cena(s) sem voz. Grave ou importe a voz no storyboard para sair completo." : ", com voz em todas as cenas.") +
      " A prévia e o botão de baixar ficam aqui embaixo.";
  }
  el.renderVideo.disabled = false;
  el.stopVideo.disabled = true;
}
el.renderVideo.onclick = generateVideo;
el.stopVideo.onclick = () => {
  videoStop = true;
  if (currentAudioSource) {
    try { currentAudioSource.stop(); } catch (e) { /* já parou */ }
    currentAudioSource = null;
  }
  el.videoStatus.textContent = "Interrompendo renderização...";
};
el.copyrightText.oninput = () => { drawVideoFrame(current, 0); scheduleSave(); };

function validAvatar(value) {
  if (typeof value !== "string" || !value) return "";
  if (value.startsWith("data:image/") && value.length <= LIMITS.avatarDataMax) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return url.href;
  } catch (e) { /* inválido */ }
  return "";
}

function applyOpenOptions(opts) {
  if (opts.teacherName) el.teacherName.value = String(opts.teacherName).slice(0, LIMITS.teacherNameMax);
  if (opts.teacherMode && MODES.includes(opts.teacherMode)) el.teacherMode.value = opts.teacherMode;
  if (opts.mode && MODES.includes(opts.mode)) el.teacherMode.value = opts.mode;
  if (typeof opts.rate === "number") applyRate(opts.rate);
  if (opts.symbol) symbol = String(opts.symbol).slice(0, 8);
  if (opts.voice) {
    const wanted = String(opts.voice).toLowerCase();
    const match = availableVoices().find(v =>
      v.voiceURI.toLowerCase() === wanted || v.name.toLowerCase().includes(wanted));
    if (match) { selectedVoiceURI = match.voiceURI; el.voiceSelect.value = match.voiceURI; }
  }
  if (opts.avatar !== undefined) { avatarData = validAvatar(opts.avatar); loadAvatarImage(); }
  if (opts.text !== undefined) el.content.value = String(opts.text).slice(0, LIMITS.textMax);
  if (opts.title !== undefined) el.lessonTitle.value = String(opts.title).slice(0, LIMITS.titleMax);
  syncTeacher();
}

window.StudioVideoAula = {
  version: VERSION,
  open: (opts = {}) => { applyOpenOptions(opts); return openProfessor(opts.autoplay !== false); },
  close: closeProfessor
};

/* Integração por iframe: handshake + origem validada */
function originAllowed(origin) {
  return origin === window.location.origin || ALLOWED_ORIGINS.includes(origin);
}
window.addEventListener("message", ev => {
  const d = ev.data || {};
  if (d.type !== "studio-videoaula:open") return;
  if (ev.source !== window.parent) return;
  if (!originAllowed(ev.origin)) {
    if (/^https?:\/\//.test(ev.origin)) {
      ev.source.postMessage({ type: "studio-videoaula:rejected", reason: "origin" }, ev.origin);
    }
    return;
  }
  const teacher = (d.teacher && typeof d.teacher === "object") ? d.teacher : {};
  applyOpenOptions({
    teacherName: teacher.name,
    teacherMode: teacher.mode,
    rate: teacher.rate,
    avatar: teacher.avatar,
    symbol: teacher.symbol,
    voice: teacher.voice,
    title: d.title,
    text: d.text
  });
  const opened = openProfessor(d.autoplay !== false);
  ev.source.postMessage(
    { type: opened ? "studio-videoaula:ack" : "studio-videoaula:rejected", reason: opened ? "" : "content" },
    ev.origin
  );
});
if (window.parent !== window) {
  // Aviso de prontidão sem nenhum dado sensível; o SDK valida origem e
  // remetente antes de enviar o conteúdo para a origem exata do app.
  window.parent.postMessage({ type: "studio-videoaula:ready", version: VERSION }, "*");
}

/* Projeto no aparelho: salvar, restaurar, exportar e importar.
   Só no Studio aberto direto (nunca em embed/iframe, para o conteúdo
   de um site cliente não ficar gravado no aparelho do visitante). */
function projectData() {
  return {
    app: "studio-videoaula",
    version: VERSION,
    savedAt: new Date().toISOString(),
    title: el.lessonTitle.value.slice(0, LIMITS.titleMax),
    content: el.content.value.slice(0, LIMITS.textMax),
    teacherName: el.teacherName.value.slice(0, LIMITS.teacherNameMax),
    teacherMode: el.teacherMode.value,
    symbol: symbol,
    rate: currentRate(),
    voiceURI: selectedVoiceURI,
    autoAdvance: el.auto.checked,
    sceneSeconds: el.sceneSeconds.value,
    copyright: el.copyrightText.value.slice(0, 80),
    scenes: scenes.slice(0, LIMITS.scenesMax).map(s => ({
      title: String(s.title).slice(0, LIMITS.titleMax),
      body: String(s.body).slice(0, 2000),
      type: String(s.type).slice(0, 40)
    })),
    current: current,
    avatar: avatarData && avatarData.length <= LIMITS.photoSaveMax ? avatarData : ""
  };
}
function saveProject(manual = false) {
  if (!persistenceEnabled) {
    if (manual) el.projectStatus.textContent = "Salvar no aparelho só funciona no Studio aberto direto, não incorporado.";
    return;
  }
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(projectData()));
    if (manual) el.projectStatus.textContent = "Projeto salvo neste aparelho.";
  } catch (e) {
    el.projectStatus.textContent = "Não foi possível salvar no aparelho (espaço cheio?). Exporte o projeto para guardar.";
  }
}
function scheduleSave() {
  if (!persistenceEnabled) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveProject(false), 600);
}
function applyProject(data) {
  if (!data || data.app !== "studio-videoaula") throw new Error("arquivo não é um projeto do Studio VideoAula");
  el.lessonTitle.value = String(data.title || "Aula interativa").slice(0, LIMITS.titleMax);
  el.content.value = String(data.content || "").slice(0, LIMITS.textMax);
  el.teacherName.value = String(data.teacherName || "Professor Virtual").slice(0, LIMITS.teacherNameMax);
  if (MODES.includes(data.teacherMode)) el.teacherMode.value = data.teacherMode;
  if (data.symbol) symbol = String(data.symbol).slice(0, 8);
  avatarData = validAvatar(data.avatar || "");
  loadAvatarImage();
  if (typeof data.copyright === "string") el.copyrightText.value = data.copyright.slice(0, 80);
  if (typeof data.rate === "number") applyRate(data.rate);
  selectedVoiceURI = typeof data.voiceURI === "string" ? data.voiceURI : "";
  const savedVoice = availableVoices().find(v => v.voiceURI === selectedVoiceURI);
  const wanted = teacherGender();
  if (savedVoice && wanted && voiceGender((savedVoice.name || "").toLowerCase()) &&
      voiceGender((savedVoice.name || "").toLowerCase()) !== wanted) {
    selectedVoiceURI = "";
  }
  el.voiceSelect.value = selectedVoiceURI;
  if (el.overlayVoice) el.overlayVoice.value = selectedVoiceURI;
  el.auto.checked = data.autoAdvance !== false;
  if (["4", "6", "8"].includes(String(data.sceneSeconds))) el.sceneSeconds.value = String(data.sceneSeconds);
  scenes = Array.isArray(data.scenes)
    ? data.scenes.slice(0, LIMITS.scenesMax)
        .filter(s => s && typeof s.body === "string")
        .map(s => ({ title: String(s.title || "Cena").slice(0, LIMITS.titleMax),
                     body: s.body.slice(0, 2000),
                     type: String(s.type || "explicação").slice(0, 40) }))
    : [];
  current = Math.max(0, Math.min(Number(data.current) || 0, Math.max(0, scenes.length - 1)));
  syncTeacher();
  syncPresets();
  if (scenes.length) render();
  else if (clean(el.content.value).length >= LIMITS.textMin) { scenes = build(el.content.value); render(); }
  updateSceneIndicator();
}
function restoreProject() {
  if (!persistenceEnabled) return;
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    applyProject(data);
    const when = data.savedAt ? new Date(data.savedAt).toLocaleString("pt-BR") : "";
    el.projectStatus.textContent = "Projeto restaurado deste aparelho" + (when ? " (salvo em " + when + ")" : "") + ".";
  } catch (e) {
    el.projectStatus.textContent = "Havia um projeto salvo, mas ele não pôde ser lido.";
  }
}
el.saveProject.onclick = () => saveProject(true);
el.clearProject.onclick = () => {
  if (!persistenceEnabled) return;
  if (!confirm("Apagar o projeto salvo neste aparelho? O conteúdo atual na tela continua.")) return;
  try { localStorage.removeItem(PROJECT_KEY); } catch (e) { /* sem armazenamento */ }
  el.projectStatus.textContent = "Projeto salvo apagado deste aparelho.";
};
el.exportProject.onclick = () => {
  const data = projectData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  const slug = clean(data.title).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "aula";
  a.href = URL.createObjectURL(blob);
  a.download = "studio-videoaula-" + slug + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  el.projectStatus.textContent = "Projeto exportado em JSON" +
    (avatarData && !data.avatar ? " (sem a foto, por tamanho)" : "") + ".";
};
el.importProject.onclick = () => el.importFile.click();
el.importFile.onchange = async () => {
  const f = el.importFile.files[0];
  el.importFile.value = "";
  if (!f) return;
  if (f.size > LIMITS.projectFileMax) {
    el.projectStatus.textContent = "Arquivo grande demais para um projeto (máximo 3 MB).";
    return;
  }
  try {
    const data = JSON.parse(await f.text());
    stopNarration();
    applyProject(data);
    saveProject(false);
    el.projectStatus.textContent = "Projeto importado: " + el.lessonTitle.value + ".";
  } catch (e) {
    el.projectStatus.textContent = "Não foi possível importar: " + e.message + ".";
  }
};

/* Código de integração com endereços absolutos derivados desta página */
(function buildIntegrationCode() {
  let sdkUrl, appUrl;
  if (/^https?:$/.test(window.location.protocol)) {
    sdkUrl = new URL("../sdk/studio-videoaula.js", window.location.href).href;
    appUrl = new URL("./index.html?embed=1", window.location.href).href;
  } else {
    sdkUrl = "https://SEU-DOMINIO/studio-videoaula/sdk/studio-videoaula.js";
    appUrl = "https://SEU-DOMINIO/studio-videoaula/app/index.html?embed=1";
  }
  el.integration.value =
    '<script src="' + sdkUrl + '"><\/script>\n' +
    '<div id="conteudo">Conteúdo didático aqui...</div>\n' +
    '<button id="professorVirtual" type="button">🎓 Professor Virtual</button>\n' +
    "<script>\n" +
    'StudioVideoAula.configure({ appUrl: "' + appUrl + '", teacherName: "Professor Virtual" });\n' +
    'document.querySelector("#professorVirtual").onclick = () =>\n' +
    '  StudioVideoAula.openFrom("#conteudo", { title: "Minha aula", autoplay: true });\n' +
    "<\/script>";
})();

el.copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(el.integration.value);
    alert("Código copiado.");
  } catch (e) {
    el.integration.select();
    document.execCommand("copy");
  }
};

syncTeacher();
syncPresets();
if (persistenceEnabled && "serviceWorker" in navigator && window.location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => { /* offline é opcional */ });
}
updatePlaybackUI();
restoreProject();
drawVideoFrame(current, 0);

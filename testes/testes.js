/*
 * Testes automatizados do Studio VideoAula — sem dependências.
 * Uso: node testes/testes.js
 * Simula o navegador (DOM, voz, microfone, gravador) e exercita o SDK e o app.
 */
"use strict";
const fs = require("fs"), assert = require("assert"), vm = require("vm"), path = require("path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "app/index.html"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app/app.js"), "utf8");
const sdkJs = fs.readFileSync(path.join(root, "sdk/studio-videoaula.js"), "utf8");
const sleep = ms => new Promise(r => setTimeout(r, ms));

function makeEl(id) {
  const classes = new Set();
  const el = { id, children: [], style: {}, dataset: {}, value: "", textContent: "",
    files: [], options: [], checked: false, disabled: false, attrs: {},
    classList: { add: c => classes.add(c), remove: c => classes.delete(c),
      contains: c => classes.has(c), toggle: (c, f) => { f ? classes.add(c) : classes.delete(c); } },
    appendChild(c) { this.children.push(c); return c; },
    append(...cs) { this.children.push(...cs); },
    querySelector(sel) { return makeEl(sel); },
    querySelectorAll() { return []; },
    setAttribute(k, v) { this.attrs[k] = v; },
    focus() {}, select() {}, remove() { this.removed = true; }, click() { this.clicked = true; if (this.onclick) this.onclick(); },
    getContext() { return new Proxy({ measureText: () => ({ width: 10 }),
      createLinearGradient: () => ({ addColorStop() {} }) },
      { get: (o, k) => k in o ? o[k] : (() => {}) }); },
    captureStream: null };
  let inner = "";
  Object.defineProperty(el, "innerHTML", {
    get: () => inner,
    set: v => { inner = v; if (v === "" || v.includes("<option")) el.children = []; }
  });
  return el;
}

function loadApp({ embed = false, storage = new Map() } = {}) {
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  const reg = {}; ids.forEach(id => reg[id] = makeEl(id));
  reg.overlay.classList.add("hidden");
  reg.teacherName.value = "Professor Carlos"; reg.teacherMode.value = "didatico";
  reg.rate.options = [{ value: "0.88" }, { value: "1" }, { value: "1.12" }]; reg.rate.value = "1";
  reg.lessonTitle.value = "Aula interativa"; reg.autoAdvance.checked = true;
  reg.sceneSeconds.value = "6"; reg.copyrightText.value = "© Teste";
  reg.videoCanvas.captureStream = () =>
    ({ getVideoTracks: () => [{}], getTracks: () => [{ stop() {} }] });
  const presets = [["Professor Carlos","didatico","👨‍🏫"],["Professora Marina","academico","👩‍🏫"],
                   ["Professor Lucas","concurso","🧑‍💼"]]
    .map(([name, mode, symbol]) => { const p = makeEl("preset");
      p.dataset = { name, mode, symbol }; return p; });
  const speeches = [], blobs = []; let msgHandler = null;
  const voices = [
    { name: "English Voice", lang: "en-US", voiceURI: "en", localService: true },
    { name: "Voz Portugal", lang: "pt-PT", voiceURI: "ptpt", localService: true },
    { name: "Voz Compact Robótica", lang: "pt-BR", voiceURI: "robot", localService: true },
    { name: "Google português do Brasil", lang: "pt-BR", voiceURI: "ptbr", localService: false },
    { name: "Microsoft Antonio Online (Natural)", lang: "pt-BR", voiceURI: "antonio", localService: false }];
  class FakeMediaRecorder {
    constructor(stream, opts) { this.mimeType = (opts && opts.mimeType) || "video/webm"; }
    static isTypeSupported(m) { return m.startsWith("video/mp4") || m.startsWith("audio/"); }
    start() {}
    stop() { this.ondataavailable && this.ondataavailable({ data: new Blob(["x".repeat(2048)]) });
             setTimeout(() => this.onstop && this.onstop(), 0); }
  }
  class FakeAudio {
    constructor() { this.duration = 1.2; }
    set src(v) { this._src = v; setTimeout(() => this.onloadedmetadata && this.onloadedmetadata(), 0); }
    get src() { return this._src; }
    play() {}
  }
  const sandbox = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    setInterval: () => 0, clearInterval: () => {}, confirm: () => true, alert: () => {},
    Blob: class extends Blob { constructor(parts, opts) { super(parts, opts); blobs.push(this); } },
    localStorage: { getItem: k => storage.has(k) ? storage.get(k) : null,
      setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
    navigator: { clipboard: { writeText: async () => {} } },
    speechSynthesis: { getVoices: () => voices, cancel() {}, pause() {}, resume() {},
      speak: u => speeches.push(u), onvoiceschanged: null },
    SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
    MediaRecorder: FakeMediaRecorder, Audio: FakeAudio, Image: class {},
    MediaStream: class { constructor(tracks) { this.tracks = tracks; } },
    AudioContext: class {
      createMediaStreamDestination() { return { stream: { getAudioTracks: () => [{}] } }; }
      async decodeAudioData() { return {}; }
      createBufferSource() { return { connect() {}, start() {}, stop() {} }; }
      close() {}
    },
    FileReader: class {} };
  sandbox.window = sandbox;
  sandbox.location = { href: "https://studio.example/app/index.html" + (embed ? "?embed=1" : ""),
    origin: "https://studio.example", protocol: "https:", search: embed ? "?embed=1" : "" };
  sandbox.parent = embed ? { postMessage() {} } : sandbox;
  sandbox.document = { body: makeEl("body"), activeElement: null,
    querySelector: s => reg[s.slice(1)] || makeEl(s),
    querySelectorAll: s => s === ".preset" ? presets : [],
    createElement: t => makeEl(t), addEventListener: () => {}, execCommand: () => {} };
  sandbox.addEventListener = (e, f) => { if (e === "message") msgHandler = f; };
  URL.createObjectURL = () => "blob:fake-" + Math.random();
  URL.revokeObjectURL = () => {};
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox);
  return { reg, speeches, storage, blobs, sandbox, presets, fireMessage: ev => msgHandler(ev) };
}

function testSdk() {
  const sent = [], listeners = {}; let modal = null;
  const make = tag => { const el = makeEl(tag);
    el.contentWindow = { postMessage: (m, o) => sent.push({ m, o }) }; return el; };
  const sandbox = { console, URL, setTimeout, clearTimeout };
  sandbox.window = sandbox;
  sandbox.location = { href: "https://cliente.example/pagina.html", origin: "https://cliente.example" };
  sandbox.document = { title: "Cliente",
    currentScript: { src: "https://studio.example/sdk/studio-videoaula.js" },
    body: Object.assign(make("body"), { appendChild(c) { modal = c; this.children.push(c); return c; } }),
    createElement: make, getElementById: () => modal, querySelector: () => null,
    addEventListener: (e, f) => listeners[e] = f,
    removeEventListener: e => delete listeners[e], activeElement: null };
  sandbox.addEventListener = (e, f) => listeners["window:" + e] = f;
  vm.createContext(sandbox);
  vm.runInContext(sdkJs, sandbox);
  const fire = (origin, data, source) => listeners["window:message"]({ origin, data, source });

  sandbox.StudioVideoAula.open({ text: "conteúdo da aula", title: "T", autoplay: false });
  const iframe = modal.children.flatMap(c => [c, ...c.children]).find(c => c.id === "iframe");
  assert.strictEqual(sent.length, 0, "nada antes do ready");
  fire("https://evil.example", { type: "studio-videoaula:ready" }, iframe.contentWindow);
  assert.strictEqual(sent.length, 0, "ready de origem errada ignorado");
  fire("https://studio.example", { type: "studio-videoaula:ready" }, iframe.contentWindow);
  assert.strictEqual(sent.length, 1, "envio único após ready");
  assert.strictEqual(sent[0].o, "https://studio.example", "origem exata, sem *");
  assert.strictEqual(sent[0].m.autoplay, false, "autoplay false preservado");
  fire("https://studio.example", { type: "studio-videoaula:ready" }, iframe.contentWindow);
  assert.strictEqual(sent.length, 1, "sem duplicar");
  listeners["keydown"]({ key: "Escape" });
  assert.strictEqual(modal.removed, true, "Esc fecha");
  assert.throws(() => sandbox.StudioVideoAula.configure({ appUrl: "file:///tmp/a.html" }), /http/);
  console.log("SDK: handshake, origem exata e Esc aprovados");
}

(async () => {
  testSdk();

  const storage = new Map();
  const a = loadApp({ storage });
  assert.strictEqual(a.reg.voiceSelect.children[0].value, "antonio", "Carlos com voz masculina");
  a.reg.launch.onclick();
  assert.ok(a.reg.overlay.classList.contains("hidden"), "sem conteúdo não abre");
  assert.ok(a.reg.contentStatus.textContent.includes("pelo menos 20"), "aviso de conteúdo");

  const longSentence = "A fotossíntese é o processo pelo qual as plantas verdes convertem a luz do sol, " +
    "a água absorvida pelas raízes e o gás carbônico do ar em glicose e oxigênio, sustentando " +
    "praticamente toda a vida conhecida no planeta Terra, dos oceanos às florestas tropicais.";
  a.reg.contentText.value = longSentence + " Esse processo acontece nos cloroplastos das folhas.";
  a.reg.autoAdvance.checked = false;
  a.reg.generate.onclick();
  assert.ok(a.reg.sceneIndicator.textContent.startsWith("Cena 1 de"), "indicador de cena");
  a.reg.speak.onclick();
  assert.ok(a.speeches[0].text.length <= 190, "fala fatiada");
  assert.strictEqual(a.speeches[0].voice.voiceURI, "antonio", "voz masculina para o Carlos");
  assert.ok(a.speeches[0].pitch < 0.85, "perfil grave do Carlos");
  assert.ok(a.reg.voiceStatus.textContent.includes("perfil Carlos"), "status mostra perfil");
  let guard = 0;
  while (a.reg.pause.disabled === false && guard++ < 20) {
    const u = a.speeches[a.speeches.length - 1]; u.onend && u.onend();
  }
  assert.ok(a.speeches.length >= 3, "trechos em sequência");
  assert.strictEqual(a.reg.stop.disabled, true, "repouso ao fim");

  a.reg.lessonTitle.value = "Fotossíntese";
  a.reg.contentText.oninput();
  await sleep(750);
  assert.strictEqual(storage.size, 1, "salvou no aparelho");
  a.reg.exportProject.onclick();
  const exported = JSON.parse(await a.blobs[a.blobs.length - 1].text());
  assert.strictEqual(exported.app, "studio-videoaula");
  a.reg.clearProject.onclick();
  assert.strictEqual(storage.size, 0, "limpar apagou");
  a.reg.importFile.files = [{ size: 100, text: async () => JSON.stringify(exported) }];
  await a.reg.importFile.onchange();
  assert.ok(a.reg.projectStatus.textContent.includes("importado"), "importou");
  const b = loadApp({ storage });
  assert.strictEqual(b.reg.lessonTitle.value, "Fotossíntese", "restaurado ao reabrir");

  b.reg.voiceSelect.value = "antonio";
  b.presets[1].onclick();
  assert.strictEqual(b.reg.teacherName.value, "Professora Marina");
  assert.strictEqual(b.reg.voiceSelect.value, "", "trocar professor volta à voz automática");
  assert.strictEqual(b.reg.voiceSelect.children[0].value, "ptbr", "Marina com voz feminina");
  b.presets[0].onclick();
  assert.strictEqual(b.reg.voiceSelect.children[0].value, "antonio", "Carlos volta à voz masculina");
  // vídeo com voz importada na cena 1
  b.reg.sceneSeconds.value = "0.1";
  const audioRow = b.reg.board.children[0].children.find(c => c.className === "sceneAudio");
  const fileInput = audioRow.children.find(c => c.type === "file");
  const wav = new Blob(["audio-fake"], { type: "audio/wav" }); wav.name = "voz.wav";
  fileInput.files = [wav];
  await fileInput.onchange();
  await sleep(50);
  assert.ok(b.reg.videoStatus.textContent.includes("Voz da cena 1 pronta"), "áudio da cena");
  await b.reg.renderVideo.onclick();
  assert.ok(b.reg.videoDownload.download.endsWith(".mp4"), "MP4 preferido");
  assert.ok(!b.reg.videoPreview.classList.contains("hidden"), "prévia visível");
  assert.strictEqual(b.reg.videoProgress.style.width, "100%", "progresso completo");

  // embed: origem maliciosa recusada, autorizada abre, nada gravado
  const embedStorage = new Map();
  const e = loadApp({ embed: true, storage: embedStorage });
  const replies = [];
  e.sandbox.parent = { postMessage: (m, o) => replies.push({ m, o }) };
  e.fireMessage({ data: { type: "studio-videoaula:open", text: "Texto com tamanho suficiente para aula.",
      title: "X" }, origin: "https://evil.example", source: e.sandbox.parent });
  assert.strictEqual(replies[0].m.type, "studio-videoaula:rejected", "origem maliciosa recusada");
  e.fireMessage({ data: { type: "studio-videoaula:open", autoplay: false, title: "Aula",
      text: "A água muda de estado físico quando recebe ou perde energia térmica sempre.",
      teacher: { name: "Professor Carlos", mode: "didatico", rate: 1 } },
    origin: "https://avi-edi.limavirtual.com.br", source: e.sandbox.parent });
  assert.ok(!e.reg.overlay.classList.contains("hidden"), "origem autorizada abre");
  await sleep(750);
  assert.strictEqual(embedStorage.size, 0, "embed não grava no aparelho");

  console.log("APP: voz, estado, projeto, vídeo e embed aprovados");
  console.log("TODOS OS TESTES PASSARAM");
})().catch(err => { console.error(err); process.exit(1); });

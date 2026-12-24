/*
 * Studio VideoAula — SDK de incorporação V10.4
 * © Nailson Rodrigues de Lima
 *
 * Uso:
 *   <script src="https://SEU-DOMINIO/studio-videoaula/sdk/studio-videoaula.js"></script>
 *   <script>
 *     StudioVideoAula.configure({
 *       appUrl: "https://SEU-DOMINIO/studio-videoaula/app/index.html?embed=1",
 *       teacherName: "Professor Virtual"
 *     });
 *     // depois, num clique:
 *     StudioVideoAula.openFrom("#conteudo", { title: "Minha aula", autoplay: true });
 *   </script>
 *
 * Segurança (Lote 1):
 * - O conteúdo só é enviado para a origem exata do appUrl (nunca "*").
 * - O SDK só aceita respostas da origem exata do app e do próprio iframe.
 * - Handshake: o app avisa "ready" e o SDK envia o conteúdo uma única vez.
 * - Se o site que incorpora estiver em outro domínio, esse domínio precisa
 *   estar na lista ALLOWED_ORIGINS do app (ver README).
 */
(function () {
  "use strict";

  var VERSION = "10.4.0";
  var LIMITS = { text: 20000, title: 120, teacherName: 60 };
  var READY_TIMEOUT_MS = 10000;

  function defaultAppUrl() {
    // Deriva do endereço deste script: .../sdk/studio-videoaula.js -> .../app/index.html
    var script = document.currentScript;
    if (script && script.src) {
      try {
        return new URL("../app/index.html?embed=1", script.src).href;
      } catch (e) { /* segue para o padrão relativo */ }
    }
    return "./app/index.html?embed=1";
  }

  var config = {
    appUrl: defaultAppUrl(),
    teacherName: "Professor Virtual",
    autoplay: true
  };

  var state = {
    wrap: null,
    iframe: null,
    status: null,
    ready: false,
    pending: null,
    appUrl: null,
    appOrigin: null,
    lastFocus: null,
    readyTimer: null,
    previousOverflow: ""
  };

  function resolveAppUrl(appUrl) {
    var url = new URL(appUrl, window.location.href);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("StudioVideoAula: appUrl precisa ser http(s). Sirva a pasta por um servidor web, não por file://.");
    }
    if (!url.searchParams.has("embed")) url.searchParams.set("embed", "1");
    return url;
  }

  function setStatus(message) {
    if (!state.status) return;
    state.status.textContent = message || "";
    state.status.style.display = message ? "flex" : "none";
  }

  function sendPending() {
    if (!state.ready || !state.pending || !state.iframe) return;
    var payload = state.pending;
    state.pending = null;
    state.iframe.contentWindow.postMessage(payload, state.appOrigin);
  }

  function onMessage(event) {
    if (!state.iframe) return;
    // Só aceita mensagens do próprio iframe e da origem exata do app.
    if (event.source !== state.iframe.contentWindow) return;
    if (event.origin !== state.appOrigin) return;
    var data = event.data || {};
    if (data.type === "studio-videoaula:ready") {
      state.ready = true;
      if (state.readyTimer) { clearTimeout(state.readyTimer); state.readyTimer = null; }
      setStatus("");
      sendPending();
    } else if (data.type === "studio-videoaula:rejected") {
      setStatus(
        "Este site (" + window.location.origin + ") ainda não está autorizado a usar o Professor Virtual. " +
        "Adicione esse domínio em ALLOWED_ORIGINS no app do Studio VideoAula."
      );
    } else if (data.type === "studio-videoaula:ack") {
      setStatus("");
    }
  }
  window.addEventListener("message", onMessage);

  function onKeydown(event) {
    if (event.key === "Escape") close();
  }

  function ensureModal(url) {
    if (state.wrap) {
      if (state.appUrl !== url.href) {
        // Nova configuração: recarrega o iframe e refaz o handshake.
        state.ready = false;
        state.appUrl = url.href;
        state.appOrigin = url.origin;
        state.iframe.src = url.href;
        armReadyTimer();
      }
      return;
    }

    state.lastFocus = document.activeElement;
    state.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    var wrap = document.createElement("div");
    wrap.id = "studio-videoaula-modal";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "Professor Virtual");
    wrap.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.84);z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:12px";

    var box = document.createElement("div");
    box.style.cssText = "position:relative;width:min(1180px,100%);height:min(860px,96vh);background:#07101a;border-radius:16px;overflow:hidden";

    var closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", "Fechar professor virtual");
    closeButton.style.cssText = "position:absolute;right:8px;top:8px;z-index:10;border:0;border-radius:999px;width:38px;height:38px;font-size:24px;cursor:pointer";
    closeButton.onclick = close;

    var status = document.createElement("div");
    status.setAttribute("role", "status");
    status.style.cssText = "position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;color:#c8d7e7;font:16px system-ui,sans-serif;line-height:1.5;background:#07101a";
    status.textContent = "Carregando o professor virtual…";

    var iframe = document.createElement("iframe");
    iframe.title = "Professor Virtual";
    iframe.allow = "autoplay";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-downloads allow-modals");
    iframe.style.cssText = "border:0;width:100%;height:100%";

    box.appendChild(status);
    box.appendChild(closeButton);
    box.appendChild(iframe);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    document.addEventListener("keydown", onKeydown);

    state.wrap = wrap;
    state.iframe = iframe;
    state.status = status;
    state.ready = false;
    state.appUrl = url.href;
    state.appOrigin = url.origin;
    iframe.src = url.href;
    armReadyTimer();
    closeButton.focus();
  }

  function armReadyTimer() {
    if (state.readyTimer) clearTimeout(state.readyTimer);
    state.readyTimer = setTimeout(function () {
      if (!state.ready) {
        setStatus("Não foi possível carregar o professor virtual. Verifique o endereço configurado em appUrl e se a pasta está publicada por HTTPS.");
      }
    }, READY_TIMEOUT_MS);
  }

  function open(opts) {
    opts = opts || {};
    var cfg = {};
    Object.keys(config).forEach(function (k) { cfg[k] = config[k]; });
    Object.keys(opts).forEach(function (k) { cfg[k] = opts[k]; });

    var url = resolveAppUrl(cfg.appUrl);
    ensureModal(url);
    if (!state.ready) setStatus("Carregando o professor virtual…");

    state.pending = {
      type: "studio-videoaula:open",
      title: String(cfg.title || document.title || "Aula").slice(0, LIMITS.title),
      text: String(cfg.text || "").slice(0, LIMITS.text),
      teacher: {
        name: String(cfg.teacherName || "Professor Virtual").slice(0, LIMITS.teacherName),
        mode: cfg.teacherMode || cfg.mode || "",
        rate: typeof cfg.rate === "number" ? cfg.rate : 1,
        avatar: typeof cfg.avatar === "string" ? cfg.avatar : "",
        symbol: typeof cfg.symbol === "string" ? cfg.symbol.slice(0, 8) : "",
        voice: typeof cfg.voice === "string" ? cfg.voice.slice(0, 120) : ""
      },
      autoplay: cfg.autoplay !== false
    };
    sendPending();
  }

  function close() {
    if (state.readyTimer) { clearTimeout(state.readyTimer); state.readyTimer = null; }
    document.removeEventListener("keydown", onKeydown);
    if (state.wrap) state.wrap.remove();
    document.body.style.overflow = state.previousOverflow || "";
    state.wrap = null;
    state.iframe = null;
    state.status = null;
    state.ready = false;
    state.pending = null;
    state.appUrl = null;
    state.appOrigin = null;
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
    state.lastFocus = null;
  }

  window.StudioVideoAula = {
    version: VERSION,
    config: config,
    configure: function (opts) {
      opts = opts || {};
      if (opts.appUrl) resolveAppUrl(opts.appUrl); // valida cedo, com erro claro
      Object.keys(opts).forEach(function (k) { config[k] = opts[k]; });
    },
    open: open,
    openFrom: function (selector, opts) {
      var node = document.querySelector(selector);
      if (!node) throw new Error("StudioVideoAula: conteúdo não encontrado: " + selector);
      var text = (node.innerText || node.textContent || "").trim();
      if (!text) throw new Error("StudioVideoAula: o conteúdo em " + selector + " está vazio.");
      var merged = {};
      Object.keys(opts || {}).forEach(function (k) { merged[k] = opts[k]; });
      merged.text = text;
      open(merged);
    },
    close: close
  };
})();

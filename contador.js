"use strict";
/*
 * Studio VideoAula — contador de acessos próprio (V10.4.4).
 * Total agregado no Supabase da Lima Virtual, sem terceiros, sem IP e
 * sem cookie de rastreamento: no máximo 1 contagem por sessão do
 * navegador (sessionStorage). Nunca conta nem exibe em modo embed
 * (iframe dentro de outro site, ex.: AVI + EDI). Se a tabela/funções
 * ainda não existirem no banco, falha em silêncio e nada aparece.
 */
(function () {
  try {
    if (window.self !== window.top) return;
    if (new URLSearchParams(window.location.search).get("embed") === "1") return;
  } catch (_) { return; }

  var SUPABASE_URL = "https://piagfpnjiwpngbikkkfp.supabase.co";
  var PUBLISHABLE_KEY = "sb_publishable_G7GV4Yox1KkbjZtjnYxFAQ_kzo9V05a";

  function show(total) {
    var el = document.getElementById("studioAccessCounter");
    if (!el || typeof total !== "number" || !isFinite(total)) return;
    el.textContent = " · " + total.toLocaleString("pt-BR") + (total === 1 ? " acesso" : " acessos");
    el.hidden = false;
  }

  async function run() {
    try {
      var counted = false;
      try { counted = sessionStorage.getItem("studio_access_counted") === "1"; } catch (_) {}
      var fn = counted ? "studio_get_page_views" : "studio_increment_page_view";
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      var r = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + fn, {
        method: "POST",
        signal: ctrl.signal,
        headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_page: "home" })
      });
      clearTimeout(timer);
      if (!r.ok) throw new Error(r.status);
      if (!counted) { try { sessionStorage.setItem("studio_access_counted", "1"); } catch (_) {} }
      show(Number(await r.json()));
    } catch (_) { /* contador oculto até o SQL ser executado */ }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();

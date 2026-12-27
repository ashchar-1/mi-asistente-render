const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const CONFIG_KEY = "asistente_pro_config_v7";
const LAST_INBOX_KEY = "asistente_pro_last_inbox_v7";
const PROCESSED_KEY = "asistente_pro_processed_v7";
const CHAT_STORAGE_KEY = "asistente_chat_context_v7";
const MEMORIA_STORAGE_KEY = "asistente_memoria_temporal_v7";
const OBF_KEY = "AsistentePro_v7_2026";

function obfuscate(str) {
  if (!str) return "";
  let out = "";
  for (let i = 0; i < str.length; i++) out += String.fromCharCode(str.charCodeAt(i) ^ OBF_KEY.charCodeAt(i % OBF_KEY.length));
  return "x:" + btoa(unescape(encodeURIComponent(out)));
}
function deobfuscate(str) {
  if (!str) return "";
  if (!String(str).startsWith("x:")) return str;
  try {
    const raw = decodeURIComponent(escape(atob(String(str).slice(2))));
    let out = "";
    for (let i = 0; i < raw.length; i++) out += String.fromCharCode(raw.charCodeAt(i) ^ OBF_KEY.charCodeAt(i % OBF_KEY.length));
    return out;
  } catch { return ""; }
}

function defaultConfig() {
  return {
    engineActive: true,
    audience: "todos",
    excluded: [],
    agenda: [],
    ignoreGroups: true,
    channels: {
      whatsapp: true, whatsapp_business: true, telegram: true,
      instagram: true, messenger: false, signal: false
    },
    cooldownGlobal: 60,
    cooldownPerContact: {},
    rules: [
      { id: "r1", name: "Saludo rápido", enabled: true, keywords: ["hola", "buenas", "hey"], useAI: false, text: "¡hola {nombre}! ¿cómo estás?", fallback: "Hola {nombre} 👋" },
      { id: "r2", name: "Respuesta por defecto (IA)", enabled: true, keywords: [], useAI: true, text: "", fallback: "Déjame revisarlo y te contesto en un momento." }
    ],
    ia: {
      provider: "gemini",
      model: "gemini-2.0-flash",
      baseUrl: "",
      apiKey: "",
      temperature: 0.6,
      maxTokens: 700,
      historyCount: 4,
      style: "por_defecto",
      context: "",
      voiceInstruction: "",
      keepContext: true,
      fallbackMessage: "Ahorita te respondo, dame un momento.",
      drafts: 3,
      modoChivo: true
    },
    appearance: "oscuro",
    recentContext: ""
  };
}

function normalizeClient(c) {
  const base = defaultConfig();
  const x = c && typeof c === "object" ? c : {};
  const iaIn = x.ia && typeof x.ia === "object" ? x.ia : {};
  const rules = Array.isArray(x.rules) ? x.rules.slice(0, 40).map((r, i) => ({
    id: String(r.id || ("r" + (i + 1))),
    name: String(r.name || ("Regla " + (i + 1))),
    enabled: r.enabled !== false,
    keywords: Array.isArray(r.keywords) ? r.keywords.map((k) => String(k).toLowerCase()) : [],
    useAI: Boolean(r.useAI),
    text: String(r.text || ""),
    fallback: String(r.fallback || "")
  })) : base.rules;

  const channels = {};
  for (const ch of ["whatsapp", "whatsapp_business", "telegram", "instagram", "messenger", "signal"]) {
    channels[ch] = x.channels ? x.channels[ch] !== false : base.channels[ch];
  }

  const cooldownPerContact = {};
  if (x.cooldownPerContact && typeof x.cooldownPerContact === "object") {
    for (const [k, v] of Object.entries(x.cooldownPerContact)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) cooldownPerContact[k] = Math.trunc(n);
    }
  }

  return {
    engineActive: x.engineActive !== false,
    audience: ["todos", "mis_contactos", "excepto", "nadie"].includes(x.audience) ? x.audience : "todos",
    excluded: Array.isArray(x.excluded) ? x.excluded.map(String) : [],
    agenda: Array.isArray(x.agenda) ? x.agenda.map(String) : [],
    ignoreGroups: x.ignoreGroups !== false,
    channels,
    cooldownGlobal: Number.isFinite(Number(x.cooldownGlobal)) ? Number(x.cooldownGlobal) : 60,
    cooldownPerContact,
    rules,
    ia: {
      provider: ["gemini", "openrouter", "openai", "anthropic", "pollinations"].includes(String(iaIn.provider || "").toLowerCase())
        ? String(iaIn.provider).toLowerCase() : "gemini",
      model: String(iaIn.model || base.ia.model),
      baseUrl: String(iaIn.baseUrl || ""),
      apiKey: String(iaIn.apiKey || ""),
      temperature: Number.isFinite(Number(iaIn.temperature)) ? Number(iaIn.temperature) : 0.6,
      maxTokens: Number.isFinite(Number(iaIn.maxTokens)) ? Number(iaIn.maxTokens) : 700,
      historyCount: Number.isFinite(Number(iaIn.historyCount)) ? Number(iaIn.historyCount) : 4,
      style: ["por_defecto", "conciso", "socratico", "formal"].includes(iaIn.style) ? iaIn.style : "por_defecto",
      context: String(iaIn.context || "").slice(0, 500),
      voiceInstruction: String(iaIn.voiceInstruction || "").slice(0, 4000),
      keepContext: iaIn.keepContext !== false,
      fallbackMessage: String(iaIn.fallbackMessage || base.ia.fallbackMessage),
      drafts: Number.isFinite(Number(iaIn.drafts)) ? Math.min(5, Math.max(1, Number(iaIn.drafts))) : 3,
      modoChivo: iaIn.modoChivo !== false
    },
    appearance: ["oscuro", "claro", "sistema"].includes(x.appearance) ? x.appearance : "oscuro",
    recentContext: String(x.recentContext || "")
  };
}

function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return defaultConfig();
    const parsed = JSON.parse(raw);
    if (parsed?.ia?.apiKey) parsed.ia.apiKey = deobfuscate(parsed.ia.apiKey);
    return normalizeClient(parsed);
  } catch {
    return defaultConfig();
  }
}

function saveConfigLocal() {
  try {
    const clone = JSON.parse(JSON.stringify(config));
    clone.ia.apiKey = obfuscate(clone.ia.apiKey || "");
    localStorage.setItem(CONFIG_KEY, JSON.stringify(clone));
  } catch {}
}

let config = loadConfig();
let syncTimer = null;

function syncConfigNow() {
  const payload = JSON.parse(JSON.stringify(config));
  payload.recentContext = (memoriaTemporal || "").slice(-4000);
  return fetch("/api/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

function scheduleSync() {
  saveConfigLocal();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncConfigNow, 500);
}

function saveAll() {
  saveConfigLocal();
  scheduleSync();
  renderAll();
}

// Estado
let memoriaTemporal = localStorage.getItem(MEMORIA_STORAGE_KEY) || "";
let lastInboxId = Number(localStorage.getItem(LAST_INBOX_KEY) || 0);
let processedIds = new Set();
try {
  processedIds = new Set(JSON.parse(localStorage.getItem(PROCESSED_KEY) || "[]"));
} catch { processedIds = new Set(); }
let lastAutoContactText = "";
let lastAutoContactTime = 0;
let simChat = [];
let activeChatTab = "excluidos";
let chatSearch = "";
let editingRuleId = null;

// Tema
function applyTheme() {
  const mode = config.appearance;
  let theme = mode;
  if (mode === "sistema") {
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
  }
  document.body.dataset.theme = theme;
}

// Navegación
function showSection(name) {
  document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === `sec-${name}`));
  document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.section === name));
  closeSidebar();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "registro") fetchLog();
}

function openSidebar() {
  $("sidebar").classList.add("open");
  $("backdrop").classList.add("show");
}
function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("backdrop").classList.remove("show");
}

// Memoria
function guardarMemoria() {
  try { localStorage.setItem(MEMORIA_STORAGE_KEY, memoriaTemporal); } catch {}
  actualizarMemoriaDisplay();
}
function actualizarMemoriaDisplay() {
  const el = $("memoriaDisplay");
  if (!el) return;
  if (!memoriaTemporal.trim()) el.textContent = "(Vacía)";
  else {
    el.textContent = memoriaTemporal;
    el.scrollTop = el.scrollHeight;
  }
}
function agregarAMemoria(linea) {
  const limpio = String(linea || "").trim();
  if (!limpio) return;
  if (memoriaTemporal && !memoriaTemporal.endsWith("\n")) memoriaTemporal += "\n";
  memoriaTemporal += limpio;
  guardarMemoria();
}

// Render stats / inicio
const AUD_LABEL = { todos: "Todos", mis_contactos: "Mis contactos", excepto: "Mis contactos excepto…", nadie: "Nadie" };

function renderStats() {
  const activeRules = config.rules.filter((r) => r.enabled !== false).length;
  $("statEngine").textContent = config.engineActive ? "Activo" : "En pausa";
  $("statAudience").textContent = AUD_LABEL[config.audience] || "Todos";
  $("statRules").textContent = `${activeRules} / ${config.rules.length}`;
  $("statIa").textContent = `${config.ia.provider} · ${config.ia.model || "—"}`;
  $("headerStatus").textContent = config.engineActive ? "Motor activo" : "En pausa";
  $("headerStatus").style.color = config.engineActive ? "var(--green)" : "var(--danger)";
  $("bottomEngineText").textContent = config.engineActive ? "Motor activo" : "Motor en pausa";
  $("bottomEngineBtn").textContent = config.engineActive ? "⏸" : "▶";
  $("inicioAudience").value = config.audience;
  $("cfgAudience").value = config.audience;
  document.querySelectorAll("#channelList input[data-channel]").forEach((cb) => {
    cb.checked = Boolean(config.channels[cb.dataset.channel]);
  });
}

// Render reglas
function renderRules() {
  const cont = $("rulesList");
  if (!cont) return;
  cont.innerHTML = config.rules.map((r) => `
    <div class="rule-item" data-id="${esc(r.id)}">
      <div class="rule-head">
        <label class="check-inline"><input type="checkbox" data-act="toggle" ${r.enabled !== false ? "checked" : ""}></label>
        <strong>${esc(r.name)}</strong>
        <span class="tag">${r.useAI ? "IA" : "Fija"}</span>
        <div class="rule-actions">
          <button data-act="up" title="Subir">↑</button>
          <button data-act="down" title="Bajar">↓</button>
          <button data-act="edit" title="Editar">✏️</button>
          <button data-act="del" title="Eliminar">🗑️</button>
        </div>
      </div>
      <div class="rule-body">
        ${r.keywords && r.keywords.length ? "Palabras: " + esc(r.keywords.join(", ")) : "Regla por defecto"}
        · ${r.useAI ? "Genera con IA" : esc(r.text || r.fallback || "")}
      </div>
    </div>
  `).join("");
}

function abrirRuleForm(rule) {
  editingRuleId = rule ? rule.id : null;
  $("ruleForm").classList.remove("hidden");
  $("ruleId").value = rule?.id || "";
  $("ruleName").value = rule?.name || "";
  $("ruleKeywords").value = (rule?.keywords || []).join(",");
  $("ruleUseAI").checked = Boolean(rule?.useAI);
  $("ruleText").value = rule?.text || "";
  $("ruleFallback").value = rule?.fallback || "";
  $("ruleForm").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Render chats
function renderChats() {
  const list = $("chatsList");
  if (!list) return;
  const names = new Set([...config.agenda, ...config.excluded, ...Object.keys(config.cooldownPerContact)]);
  let arr = Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b));
  if (chatSearch) arr = arr.filter((n) => n.toLowerCase().includes(chatSearch.toLowerCase()));

  if (!arr.length) {
    list.innerHTML = `<p class="hint">Sin contactos. Añade uno o usa “Conectar agenda”.</p>`;
  } else if (activeChatTab === "excluidos") {
    list.innerHTML = arr.map((n) => `
      <div class="chat-item">
        <label class="check-inline" style="flex:1;">
          <input type="checkbox" data-exclude="${esc(n)}" ${config.excluded.includes(n) ? "checked" : ""}>
          <span>${esc(n)}</span>
        </label>
      </div>
    `).join("");
  } else {
    list.innerHTML = arr.map((n) => `
      <div class="chat-item">
        <span style="flex:1;">${esc(n)}</span>
        <input type="number" min="0" max="3600" data-cooldown="${esc(n)}"
          value="${config.cooldownPerContact[n] ?? ""}" placeholder="${config.cooldownGlobal}s">
      </div>
    `).join("");
  }
  $("chatsCounter").textContent = `${arr.length} chats · ${config.excluded.length} excluidos`;
}

// Render IA
function renderIA() {
  $("iaContext").value = config.ia.context;
  $("iaStyle").value = config.ia.style;
  $("iaVoice").value = config.ia.voiceInstruction;
  $("iaKeep").checked = config.ia.keepContext;
  $("iaChivo").checked = config.ia.modoChivo;
  $("iaDrafts").value = String(config.ia.drafts);
}

// Render config
function renderConfigFields() {
  document.querySelectorAll("#providerTabs .tab").forEach((t) =>
    t.classList.toggle("active", t.dataset.provider === config.ia.provider));
  $("cfgModel").value = config.ia.model;
  $("cfgBaseUrl").value = config.ia.baseUrl;
  $("cfgApiKey").value = config.ia.apiKey;
  $("cfgTemp").value = config.ia.temperature;
  $("cfgTempVal").textContent = config.ia.temperature;
  $("cfgMaxTokens").value = config.ia.maxTokens;
  $("cfgHistory").value = config.ia.historyCount;
  $("cfgFallback").value = config.ia.fallbackMessage;
  $("cfgAppearance").value = config.appearance;
  $("cfgCooldown").value = config.cooldownGlobal;
  $("cfgAudience").value = config.audience;
}

function renderAll() {
  applyTheme();
  renderStats();
  renderRules();
  renderChats();
  renderIA();
  renderConfigFields();
  actualizarMemoriaDisplay();
  const incomingUrl = location.origin + "/api/incoming";
  if ($("incomingUrl")) $("incomingUrl").textContent = incomingUrl;
  if ($("cfgIncomingUrl")) $("cfgIncomingUrl").textContent = incomingUrl;
  if ($("helpUrl")) $("helpUrl").textContent = incomingUrl;
}

// Log
async function fetchLog() {
  try {
    const r = await fetch("/api/log");
    if (!r.ok) return;
    const d = await r.json();
    const logs = (d.logs || []).slice().reverse();
    $("logCounter").textContent = `${logs.length} eventos`;
    $("logList").innerHTML = logs.map((l) => `
      <div class="log-item">
        <span class="log-time">${new Date(l.time).toLocaleString()}</span>
        · <span class="log-type">${esc(l.type || "evento")}</span>
        ${l.from ? `· ${esc(l.from)}` : ""}
        ${l.rule ? `· regla: ${esc(l.rule)}` : ""}
        ${l.reason ? `· ${esc(l.reason)}` : ""}
        ${l.detail ? `· ${esc(l.detail)}` : ""}
        ${l.text ? `<div class="hint">${esc(String(l.text).slice(0, 160))}</div>` : ""}
      </div>
    `).join("") || `<p class="hint">Sin eventos.</p>`;
  } catch {}
}

// Borradores
function obtenerTelefonoLimpio() {
  const raw = ($("contacto")?.value || "").trim();
  const soloDigitos = raw.replace(/[^\d]/g, "");
  return soloDigitos.length >= 7 ? soloDigitos : "";
}
function enviarWhatsApp(texto) {
  const tel = obtenerTelefonoLimpio();
  const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
  window.open(url, "_blank");
}
function enviarTelegram(texto) {
  window.open(`https://t.me/share/url?url=&text=${encodeURIComponent(texto)}`, "_blank");
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const a = document.createElement("textarea");
    a.value = texto; document.body.appendChild(a); a.select();
    document.execCommand("copy"); a.remove();
  }
}
async function compartirNativo(texto) {
  if (navigator.share) {
    try { await navigator.share({ text: texto }); } catch {}
  } else { await copiar(texto); }
}
function tarjeta(titulo, contenido, extra = null, clase = "") {
  const t = document.createElement("article");
  t.className = "tarjeta" + (clase ? " " + clase : "");
  const h = document.createElement("h3");
  h.textContent = titulo;
  t.appendChild(h);
  if (contenido) {
    const pre = document.createElement("pre");
    pre.textContent = contenido;
    t.appendChild(pre);
  }
  if (extra) t.appendChild(extra);
  return t;
}

function tarjetaBorrador(borrador, i, sufijo = "") {
  const t = document.createElement("article");
  t.className = "tarjeta";
  const h = document.createElement("h3");
  h.textContent = `Borrador ${i + 1}${sufijo ? " · " + sufijo : ""} (editable)`;
  t.appendChild(h);

  const area = document.createElement("textarea");
  area.rows = 3;
  area.value = borrador;
  t.appendChild(area);

  let ultimo = "";
  function registrar(val) {
    const limpio = val.trim();
    if (!limpio || limpio === ultimo) return;
    agregarAMemoria(`Yo: ${limpio}`);
    ultimo = limpio;
    btnUsado.textContent = "Guardado ✅";
    btnUsado.disabled = true;
  }

  const cont = document.createElement("div");
  cont.className = "acciones-borrador";

  const btnCopiar = document.createElement("button");
  btnCopiar.textContent = "Copiar";
  btnCopiar.onclick = async () => {
    const v = area.value.trim(); await copiar(v); registrar(v);
    btnCopiar.textContent = "Copiado ✅";
    setTimeout(() => (btnCopiar.textContent = "Copiar"), 1200);
  };

  const btnWA = document.createElement("button");
  btnWA.className = "btn-wa"; btnWA.textContent = "WhatsApp";
  btnWA.onclick = () => { const v = area.value.trim(); enviarWhatsApp(v); registrar(v); };

  const btnTG = document.createElement("button");
  btnTG.className = "btn-tg"; btnTG.textContent = "Telegram";
  btnTG.onclick = () => { const v = area.value.trim(); enviarTelegram(v); registrar(v); };

  const btnShare = document.createElement("button");
  btnShare.textContent = "Compartir";
  btnShare.onclick = () => { const v = area.value.trim(); compartirNativo(v); registrar(v); };

  const btnUsado = document.createElement("button");
  btnUsado.className = "btn-usado"; btnUsado.textContent = "✅ Usé este";
  btnUsado.onclick = () => registrar(area.value);

  cont.append(btnCopiar, btnWA, btnTG, btnShare, btnUsado);
  t.appendChild(cont);
  return t;
}

function renderResultados(data, opts = {}) {
  const cont = $("resultados");
  cont.replaceChildren();
  if (data.analysis) cont.appendChild(tarjeta("Análisis de la situación", data.analysis));
  (data.drafts || []).forEach((b, i) => cont.appendChild(tarjetaBorrador(b, i, opts.sufijo || "")));
  if (data.lesson) cont.appendChild(tarjeta("🎓 Cómo responder bien aquí", data.lesson, null, "leccion"));
  if (data.explanation) cont.appendChild(tarjeta("Por qué funciona", data.explanation));
  if (Array.isArray(data.sources) && data.sources.length) {
    const ul = document.createElement("ul");
    ul.className = "fuentes";
    data.sources.forEach((s) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = s.url; a.target = "_blank"; a.textContent = s.title || s.url;
      li.appendChild(a); ul.appendChild(li);
    });
    cont.appendChild(tarjeta("Fuentes consultadas", null, ul));
  }
}

// Polling inbox
function saveInboxState() {
  try {
    localStorage.setItem(LAST_INBOX_KEY, String(lastInboxId));
    const arr = Array.from(processedIds).slice(-300);
    localStorage.setItem(PROCESSED_KEY, JSON.stringify(arr));
  } catch {}
}

async function pollInbox() {
  try {
    const r = await fetch("/api/inbox");
    if (!r.ok) return;
    const d = await r.json();
    const items = d.inbox || [];
    if (!items.length) return;

    const maxId = items[items.length - 1].id;
    const nuevos = items.filter((it) => it.id > lastInboxId && !processedIds.has(it.id));
    if (!nuevos.length) {
      if (maxId > lastInboxId) { lastInboxId = maxId; saveInboxState(); }
      return;
    }

    for (const item of nuevos) {
      processedIds.add(item.id);
      if (item.fromMe) {
        agregarAMemoria(`Yo: ${item.text}`);
        continue;
      }

      const from = item.from || "Contacto";
      const texto = item.text || "";
      if ($("incoming")) $("incoming").value = texto;
      if ($("contacto") && (! $("contacto").value.trim() || $("contacto").value.trim() === from)) $("contacto").value = from;

      agregarAMemoria(`Contacto: ${texto}`);
      lastAutoContactText = texto;
      lastAutoContactTime = Date.now();

      const banner = $("autoBanner");
      if (banner) {
        banner.classList.remove("hidden");
        banner.textContent = `Nuevo mensaje de ${from}${item.rule ? " · regla: " + item.rule : ""}`;
      }
      if ($("bottomStatus")) $("bottomStatus").textContent = `Nuevo mensaje de ${from}`;

      if (Array.isArray(item.drafts) && item.drafts.length) {
        renderResultados({ analysis: item.analysis || "", drafts: item.drafts }, { sufijo: item.rule || "auto" });
        $("estado").textContent = `Borradores automáticos listos (${item.rule || "motor"}). Revisa y envía.`;
        $("estado").classList.remove("error");
      } else {
        $("resultados").replaceChildren();
        $("estado").textContent = "Mensaje nuevo recibido. Pulsa Analizar y generar.";
        $("estado").classList.remove("error");
      }
    }

    lastInboxId = Math.max(lastInboxId, maxId);
    saveInboxState();
  } catch {}
}

// Formulario asistente
async function handleGenerate(e) {
  e.preventDefault();
  const texto = $("incoming").value.trim();
  if (!texto) {
    $("estado").textContent = "Pega el mensaje recibido o espera uno del motor.";
    $("estado").classList.add("error");
    return;
  }

  const dupAuto = texto === lastAutoContactText && Date.now() - lastAutoContactTime < 30000;
  if (!dupAuto) agregarAMemoria(`Contacto: ${texto}`);

  $("btnGenerar").disabled = true;
  $("resultados").replaceChildren();
  $("estado").textContent = "Generando...";
  $("estado").classList.remove("error");
  $("autoBanner").classList.add("hidden");

  await syncConfigNow();

  try {
    const res = await fetch("/api/assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        incoming: texto,
        contacto: $("contacto").value.trim(),
        situation: $("situation").value.trim(),
        goal: $("goal").value.trim(),
        tone: $("tone").value,
        n: Number($("n").value),
        teach: $("teach").checked,
        explain: $("explain").checked,
        research: $("research").checked,
        modoChivo: $("modoChivo").checked,
        chatContext: $("chatContext").value.trim(),
        memoriaTemporal
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Error desconocido.");
    renderResultados(data);
    $("incoming").value = "";
    $("estado").textContent = "Listo. Edita, copia o envía; tu respuesta se guarda para el siguiente mensaje.";
  } catch (err) {
    $("estado").textContent = err.message || "No se pudo generar.";
    $("estado").classList.add("error");
  } finally {
    $("btnGenerar").disabled = false;
  }
}

// Simulador
function renderSim() {
  const cont = $("simOutput");
  if (!cont) return;
  cont.replaceChildren();
  simChat.forEach((m) => {
    if (m.role === "user") {
      cont.appendChild(tarjeta(`Tú → ${m.from}`, m.text));
    } else if (m.role === "bot") {
      const r = m.result || {};
      if (r.ignored) {
        cont.appendChild(tarjeta(`Bot (ignorado: ${r.reason})`, "No respondería por la configuración actual."));
      } else {
        const extra = document.createElement("div");
        extra.className = "acciones-borrador";
        (r.drafts || []).forEach((d, i) => {
          const b = document.createElement("button");
          b.textContent = `Copiar ${i + 1}`;
          b.onclick = () => copiar(d);
          extra.appendChild(b);
        });
        const t = tarjeta(`Bot · regla: ${r.rule || "—"}`, r.analysis || "", extra);
        (r.drafts || []).forEach((d, i) => {
          const pre = document.createElement("pre");
          pre.textContent = `${i + 1}. ${d}`;
          t.insertBefore(pre, extra);
        });
        cont.appendChild(t);
      }
    }
  });
}

async function simSend() {
  const text = $("simText").value.trim();
  if (!text) return;
  const from = $("simFrom").value.trim() || "Contacto";
  const channel = $("simChannel").value;
  const isGroup = $("simGroup").checked;

  simChat.push({ role: "user", from, text });
  $("simText").value = "";
  renderSim();

  await syncConfigNow();
  try {
    const r = await fetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from, text, channel, isGroup })
    });
    const data = await r.json();
    simChat.push({ role: "bot", result: data });
    renderSim();
  } catch (e) {
    simChat.push({ role: "bot", result: { ignored: true, reason: e.message } });
    renderSim();
  }
}

// Config handlers
function bindConfigInputs() {
  $("cfgModel").addEventListener("input", (e) => { config.ia.model = e.target.value; saveAll(); });
  $("cfgBaseUrl").addEventListener("input", (e) => { config.ia.baseUrl = e.target.value; saveAll(); });
  $("cfgApiKey").addEventListener("input", (e) => { config.ia.apiKey = e.target.value; saveAll(); });
  $("cfgTemp").addEventListener("input", (e) => {
    config.ia.temperature = Number(e.target.value);
    $("cfgTempVal").textContent = config.ia.temperature;
    saveAll();
  });
  $("cfgMaxTokens").addEventListener("input", (e) => { config.ia.maxTokens = Number(e.target.value) || 700; saveAll(); });
  $("cfgHistory").addEventListener("input", (e) => { config.ia.historyCount = Number(e.target.value) || 0; saveAll(); });
  $("cfgFallback").addEventListener("input", (e) => { config.ia.fallbackMessage = e.target.value; saveAll(); });
  $("cfgAppearance").addEventListener("change", (e) => { config.appearance = e.target.value; saveAll(); });
  $("cfgCooldown").addEventListener("input", (e) => { config.cooldownGlobal = Number(e.target.value) || 0; saveAll(); });
  $("cfgAudience").addEventListener("change", (e) => { config.audience = e.target.value; saveAll(); });

  $("btnToggleKey").addEventListener("click", () => {
    const inp = $("cfgApiKey");
    inp.type = inp.type === "password" ? "text" : "password";
    $("btnToggleKey").textContent = inp.type === "password" ? "Ver" : "Ocultar";
  });

  $("providerTabs").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-provider]");
    if (!btn) return;
    config.ia.provider = btn.dataset.provider;
    saveAll();
  });

  $("btnTestAI").addEventListener("click", async () => {
    $("testAIResult").textContent = "Probando...";
    try {
      const r = await fetch("/api/test-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: config.ia.provider,
          model: config.ia.model,
          baseUrl: config.ia.baseUrl,
          apiKey: config.ia.apiKey
        })
      });
      const d = await r.json();
      $("testAIResult").textContent = d.ok ? `✅ Conexión OK: ${d.text}` : `❌ ${d.error}`;
      $("testAIResult").style.color = d.ok ? "var(--green)" : "var(--danger)";
    } catch (e) {
      $("testAIResult").textContent = `❌ ${e.message}`;
      $("testAIResult").style.color = "var(--danger)";
    }
  });

  $("btnExport").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "asistente-pro-config.json";
    a.click();
  });

  $("importFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        config = normalizeClient(parsed);
        saveAll();
        syncConfigNow();
        alert("Configuración importada.");
      } catch {
        alert("JSON inválido.");
      }
    };
    reader.readAsText(file);
  });

  $("btnCopyIncoming").addEventListener("click", () => copiar(location.origin + "/api/incoming"));
  $("btnCopyIncoming2").addEventListener("click", () => copiar(location.origin + "/api/incoming"));
}

// Bindings generales
function bindGeneral() {
  $("btnEnter").addEventListener("click", () => {
    $("splash").style.display = "none";
    try { sessionStorage.setItem("pro_splash", "1"); } catch {}
  });
  if (sessionStorage.getItem("pro_splash")) $("splash").style.display = "none";

  $("btnMenu").addEventListener("click", openSidebar);
  $("backdrop").addEventListener("click", closeSidebar);
  $("btnGear").addEventListener("click", () => showSection("config"));

  document.querySelectorAll(".nav-link").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); showSection(a.dataset.section); });
  });

  $("bottomEngineBtn").addEventListener("click", () => {
    config.engineActive = !config.engineActive;
    saveAll();
    syncConfigNow();
  });

  $("inicioAudience").addEventListener("change", (e) => { config.audience = e.target.value; saveAll(); });
  $("channelList").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-channel]");
    if (!cb) return;
    config.channels[cb.dataset.channel] = cb.checked;
    saveAll();
  });

  $("btnIrSim").addEventListener("click", () => showSection("simulador"));
  $("btnIrChats").addEventListener("click", () => showSection("chats"));

  // Asistente
  $("formulario").addEventListener("submit", handleGenerate);
  $("btnLimpiarMemoria").addEventListener("click", () => {
    if (confirm("¿Vaciar la secuencia actual?")) { memoriaTemporal = ""; guardarMemoria(); }
  });
  if (localStorage.getItem(CHAT_STORAGE_KEY)) $("chatContext").value = localStorage.getItem(CHAT_STORAGE_KEY);
  $("chatContext").addEventListener("input", () => {
    try { localStorage.setItem(CHAT_STORAGE_KEY, $("chatContext").value); } catch {}
  });
  $("chatFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) { alert("Máximo 4.5 MB."); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      $("chatContext").value = ev.target.result;
      localStorage.setItem(CHAT_STORAGE_KEY, $("chatContext").value);
      alert("Chat base guardado.");
    };
    reader.readAsText(file);
  });
  $("btnLimpiarChat").addEventListener("click", () => {
    if (confirm("¿Borrar chat base?")) {
      $("chatContext").value = ""; $("chatFile").value = "";
      localStorage.removeItem(CHAT_STORAGE_KEY);
    }
  });
  document.querySelectorAll(".chip[data-instruccion]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ins = btn.dataset.instruccion || "";
      const actual = $("goal").value.trim();
      $("goal").value = actual ? `${actual} ${ins}` : ins;
      $("research").checked = btn.dataset.research !== "off";
      $("goal").focus();
    });
  });

  // Registro manual "Yo:"
  const memBox = $("memoriaDisplay").closest(".memoria-box");
  const cont = document.createElement("div");
  cont.className = "inline";
  cont.style.marginTop = "8px";
  const inp = document.createElement("input");
  inp.type = "text";
  inp.placeholder = "Si respondiste directo en WhatsApp, pega aquí lo que enviaste...";
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "btn-ghost"; btn.textContent = "Guardar";
  btn.onclick = () => { const v = inp.value.trim(); if (!v) return; agregarAMemoria(`Yo: ${v}`); inp.value = ""; };
  cont.append(inp, btn);
  memBox.appendChild(cont);

  // Chats
  document.querySelectorAll(".tab[data-tab]").forEach((t) => {
    t.addEventListener("click", () => {
      activeChatTab = t.dataset.tab;
      document.querySelectorAll(".tab[data-tab]").forEach((x) => x.classList.toggle("active", x === t));
      renderChats();
    });
  });
  $("chatSearch").addEventListener("input", (e) => { chatSearch = e.target.value; renderChats(); });
  $("btnChatAdd").addEventListener("click", () => {
    const v = $("chatAddInput").value.trim();
    if (!v) return;
    if (!config.agenda.includes(v)) config.agenda.push(v);
    $("chatAddInput").value = "";
    saveAll();
  });
  $("btnReloadChats").addEventListener("click", renderChats);
  $("btnSelectAllChats").addEventListener("click", () => {
    if (activeChatTab !== "excluidos") return;
    const names = Array.from(new Set([...config.agenda, ...config.excluded]));
    const allExcluded = names.every((n) => config.excluded.includes(n));
    config.excluded = allExcluded ? [] : names;
    saveAll();
  });
  $("btnConnectAgenda").addEventListener("click", () => {
    const raw = $("chatContext").value || "";
    const re = /^\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}\s*-\s*([^:]+):/gm;
    let m; let added = 0;
    const set = new Set(config.agenda);
    while ((m = re.exec(raw))) {
      const name = m[1].trim();
      if (name && !set.has(name)) { set.add(name); added++; }
    }
    config.agenda = Array.from(set);
    saveAll();
    alert(`Agenda conectada: ${added} contactos nuevos.`);
  });
  $("chatsList").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-exclude]");
    if (cb) {
      const n = cb.dataset.exclude;
      if (cb.checked) { if (!config.excluded.includes(n)) config.excluded.push(n); }
      else { config.excluded = config.excluded.filter((x) => x !== n); }
      saveAll();
    }
  });
  $("chatsList").addEventListener("change", (e) => {
    const inp2 = e.target.closest("input[data-cooldown]");
    if (!inp2) return;
    const n = inp2.dataset.cooldown;
    const v = inp2.value.trim();
    if (v === "") delete config.cooldownPerContact[n];
    else config.cooldownPerContact[n] = Math.max(0, Math.trunc(Number(v) || 0));
    saveAll();
  });

  // Reglas
  $("btnNewRule").addEventListener("click", () => abrirRuleForm(null));
  $("btnRuleCancel").addEventListener("click", () => { $("ruleForm").classList.add("hidden"); editingRuleId = null; });
  $("ruleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("ruleName").value.trim();
    if (!name) return alert("Ponle nombre a la regla.");
    const rule = {
      id: editingRuleId || ("r" + Date.now()),
      name,
      enabled: true,
      keywords: $("ruleKeywords").value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      useAI: $("ruleUseAI").checked,
      text: $("ruleText").value.trim(),
      fallback: $("ruleFallback").value.trim()
    };
    const idx = config.rules.findIndex((r) => r.id === rule.id);
    if (idx >= 0) config.rules[idx] = { ...config.rules[idx], ...rule };
    else config.rules.push(rule);
    $("ruleForm").classList.add("hidden");
    editingRuleId = null;
    saveAll();
  });
  $("rulesList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const item = btn.closest(".rule-item");
    const id = item.dataset.id;
    const idx = config.rules.findIndex((r) => r.id === id);
    if (idx < 0) return;
    const act = btn.dataset.act;
    if (act === "up" && idx > 0) { [config.rules[idx - 1], config.rules[idx]] = [config.rules[idx], config.rules[idx - 1]]; saveAll(); }
    if (act === "down" && idx < config.rules.length - 1) { [config.rules[idx + 1], config.rules[idx]] = [config.rules[idx], config.rules[idx + 1]]; saveAll(); }
    if (act === "del" && confirm("¿Eliminar regla?")) { config.rules.splice(idx, 1); saveAll(); }
    if (act === "edit") abrirRuleForm(config.rules[idx]);
  });
  $("rulesList").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-act='toggle']");
    if (!cb) return;
    const id = cb.closest(".rule-item").dataset.id;
    const r = config.rules.find((x) => x.id === id);
    if (r) { r.enabled = cb.checked; saveAll(); }
  });

  // IA
  $("iaContext").addEventListener("input", (e) => { config.ia.context = e.target.value; saveAll(); });
  $("iaStyle").addEventListener("change", (e) => { config.ia.style = e.target.value; saveAll(); });
  $("iaVoice").addEventListener("input", (e) => { config.ia.voiceInstruction = e.target.value; saveAll(); });
  $("iaKeep").addEventListener("change", (e) => { config.ia.keepContext = e.target.checked; saveAll(); });
  $("iaChivo").addEventListener("change", (e) => { config.ia.modoChivo = e.target.checked; saveAll(); });
  $("iaDrafts").addEventListener("change", (e) => { config.ia.drafts = Number(e.target.value); saveAll(); });

  // Simulador
  $("btnSimSend").addEventListener("click", simSend);
  $("btnSimClear").addEventListener("click", () => { simChat = []; renderSim(); });

  // Registro
  $("btnClearLog").addEventListener("click", async () => {
    await fetch("/api/log/clear", { method: "POST" });
    fetchLog();
  });

  bindConfigInputs();
}

async function initHealth() {
  try {
    const r = await fetch("/api/health");
    const d = await r.json();
    $("iaHumanizer").textContent = d.humanizer
      ? "Humanizador: cargado ✅"
      : "Humanizador: no encontrado (se usan reglas básicas)";
  } catch {
    $("iaHumanizer").textContent = "Humanizador: sin conexión";
  }
}

// Init
bindGeneral();
renderAll();
syncConfigNow();
initHealth();
setInterval(pollInbox, 4000);
pollInbox();
setInterval(() => {
  if (document.visibilityState === "visible") syncConfigNow();
}, 30000);
setInterval(() => {
  if ($("sec-registro").classList.contains("active")) fetchLog();
}, 8000);

const CHAT_STORAGE_KEY = "asistente_chat_context_v8";
const MEMORIA_STORAGE_KEY = "asistente_memoria_temporal_v8";
const LAST_ID_KEY = "asistente_last_inbox_id_v8";

const formulario = document.getElementById("formulario");
const incoming = document.getElementById("incoming");
const situation = document.getElementById("situation");
const goal = document.getElementById("goal");
const contacto = document.getElementById("contacto");
const tone = document.getElementById("tone");
const n = document.getElementById("n");
const modoChivo = document.getElementById("modoChivo");
const teach = document.getElementById("teach");
const explain = document.getElementById("explain");
const research = document.getElementById("research");
const btnGenerar = document.getElementById("btnGenerar");
const estado = document.getElementById("estado");
const resultados = document.getElementById("resultados");

const chatFile = document.getElementById("chatFile");
const chatContext = document.getElementById("chatContext");
const btnLimpiarChat = document.getElementById("btnLimpiarChat");

const memoriaDisplay = document.getElementById("memoriaDisplay");
const btnLimpiarMemoria = document.getElementById("btnLimpiarMemoria");

let memoriaTemporal = "";
try {
  memoriaTemporal = localStorage.getItem(MEMORIA_STORAGE_KEY) || "";
} catch {}

let lastInboxId = 0;
try {
  lastInboxId = Number(localStorage.getItem(LAST_ID_KEY) || 0);
} catch {}

function guardarMemoria() {
  try {
    localStorage.setItem(MEMORIA_STORAGE_KEY, memoriaTemporal);
  } catch {}
  actualizarMemoriaDisplay();
}

function actualizarMemoriaDisplay() {
  if (!memoriaDisplay) return;
  if (memoriaTemporal.trim() === "") {
    memoriaDisplay.textContent = "(Vacía)";
  } else {
    memoriaDisplay.textContent = memoriaTemporal;
    memoriaDisplay.scrollTop = memoriaDisplay.scrollHeight;
  }
}

function agregarAMemoria(linea) {
  const limpio = String(linea || "").trim();
  if (!limpio) return;
  if (memoriaTemporal && !memoriaTemporal.endsWith("\n")) memoriaTemporal += "\n";
  memoriaTemporal += limpio;
  guardarMemoria();
}

if (btnLimpiarMemoria) {
  btnLimpiarMemoria.addEventListener("click", () => {
    if (confirm("¿Vaciar la secuencia actual?")) {
      memoriaTemporal = "";
      guardarMemoria();
    }
  });
}

// Casilla para guardar manualmente lo que respondiste directo en WhatsApp
(function agregarRegistroManual() {
  if (!memoriaDisplay) return;
  const caja = memoriaDisplay.closest(".memoria-box") || memoriaDisplay.parentElement;
  if (!caja) return;

  const cont = document.createElement("div");
  cont.style.cssText = "display:flex; gap:6px; margin-top:8px;";

  const inp = document.createElement("input");
  inp.type = "text";
  inp.placeholder = "Si respondiste directo en WhatsApp, pega aquí lo que enviaste...";
  inp.style.cssText =
    "flex:1; padding:8px; border-radius:8px; border:1px solid #475569; background:#0f172a; color:#e2e8f0; font-size:0.82rem;";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn-mini";
  btn.style.color = "#38bdf8";
  btn.textContent = "Guardar";
  btn.addEventListener("click", () => {
    const v = inp.value.trim();
    if (!v) return;
    agregarAMemoria(`Yo: ${v}`);
    inp.value = "";
  });

  cont.append(inp, btn);
  caja.appendChild(cont);
})();

if (localStorage.getItem(CHAT_STORAGE_KEY) && chatContext) {
  chatContext.value = localStorage.getItem(CHAT_STORAGE_KEY);
}
actualizarMemoriaDisplay();

// --- IMPORTAR CHAT BASE ---
if (chatFile) {
  chatFile.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      alert("El archivo supera los 4.5 MB.");
      chatFile.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      chatContext.value = ev.target.result;
      try {
        localStorage.setItem(CHAT_STORAGE_KEY, chatContext.value);
      } catch {}
      alert("Chat base guardado. No hace falta volver a subirlo.");
    };
    reader.readAsText(file);
  });
}

if (chatContext) {
  chatContext.addEventListener("input", () => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, chatContext.value);
    } catch {}
  });
}

if (btnLimpiarChat) {
  btnLimpiarChat.addEventListener("click", () => {
    if (confirm("¿Borrar chat base?")) {
      chatContext.value = "";
      chatFile.value = "";
      localStorage.removeItem(CHAT_STORAGE_KEY);
    }
  });
}

// --- POLLING BANDEJA (MACRODROID) ---
async function pollInbox() {
  try {
    const r = await fetch("/api/inbox");
    if (!r.ok) return;
    const d = await r.json();
    if (!d.inbox || !d.inbox.length) return;

    // Si no hay ID guardado (primera vez o navegador limpio),
    // aceptamos mensajes recientes de los últimos 3 minutos
    if (!lastInboxId) {
      lastInboxId = Date.now() - 3 * 60 * 1000;
    }

    const nuevos = d.inbox.filter((item) => item.id > lastInboxId);
    if (!nuevos.length) return;

    lastInboxId = nuevos[nuevos.length - 1].id;
    try {
      localStorage.setItem(LAST_ID_KEY, String(lastInboxId));
    } catch {}

    const entrantes = [];
    for (const item of nuevos) {
      if (item.fromMe) {
        agregarAMemoria(`Yo: ${item.text}`);
      } else {
        entrantes.push(item);
      }
    }

    const bloque = entrantes
      .map((x) => (x.text || "").trim())
      .filter(Boolean)
      .join("\n");

    if (bloque) {
      const actual = incoming.value.trim();
      incoming.value = actual ? `${actual}\n${bloque}` : bloque;
    }

    const ultimoEntrante = entrantes[entrantes.length - 1];
    if (contacto && !contacto.value.trim() && ultimoEntrante?.from) {
      contacto.value = ultimoEntrante.from;
    }
  } catch {}
}

setInterval(pollInbox, 4000);
pollInbox();

// --- CHIPS DE INSTRUCCIONES ---
document.querySelectorAll(".chip[data-instruccion]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const instruccion = btn.dataset.instruccion || "";
    const actual = goal.value.trim();
    goal.value = actual ? `${actual} ${instruccion}` : instruccion;
    research.checked = btn.dataset.research !== "off";
    goal.focus();
  });
});

function mostrarEstado(msg, esError = false) {
  estado.textContent = msg;
  estado.classList.toggle("error", esError);
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const a = document.createElement("textarea");
    a.value = texto;
    document.body.appendChild(a);
    a.select();
    document.execCommand("copy");
    a.remove();
  }
}

function obtenerTelefonoLimpio() {
  const raw = (contacto?.value || "").trim();
  const soloDigitos = raw.replace(/[^\d]/g, "");
  return soloDigitos.length >= 7 ? soloDigitos : "";
}

function enviarWhatsApp(texto) {
  const tel = obtenerTelefonoLimpio();
  const url = tel
    ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
    : `https://wa.me/?text=${encodeURIComponent(texto)}`;
  window.open(url, "_blank");
}

function enviarTelegram(texto) {
  const url = `https://t.me/share/url?url=&text=${encodeURIComponent(texto)}`;
  window.open(url, "_blank");
}

async function compartirNativo(texto) {
  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
    } catch {}
  } else {
    await copiar(texto);
    alert("Texto copiado al portapapeles.");
  }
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

function tarjetaBorrador(borrador, i) {
  const t = document.createElement("article");
  t.className = "tarjeta";

  const h = document.createElement("h3");
  h.textContent = `Borrador ${i + 1} (editable)`;
  t.appendChild(h);

  const area = document.createElement("textarea");
  area.rows = 3;
  area.value = borrador;
  t.appendChild(area);

  let ultimoRegistrado = "";

  function registrarRespuesta(valor) {
    const limpio = String(valor || "").trim();
    if (!limpio || limpio === ultimoRegistrado) return;
    agregarAMemoria(`Yo: ${limpio}`);
    ultimoRegistrado = limpio;
    btnUsado.textContent = "Guardado en secuencia ✅";
    btnUsado.disabled = true;
  }

  const cont = document.createElement("div");
  cont.className = "acciones-borrador";

  const btnCopiar = document.createElement("button");
  btnCopiar.type = "button";
  btnCopiar.textContent = "Copiar";
  btnCopiar.addEventListener("click", async () => {
    const val = area.value.trim();
    await copiar(val);
    registrarRespuesta(val);
    btnCopiar.textContent = "Copiado ✅";
    setTimeout(() => (btnCopiar.textContent = "Copiar"), 1200);
  });

  const btnWA = document.createElement("button");
  btnWA.type = "button";
  btnWA.className = "btn-wa";
  btnWA.textContent = "WhatsApp";
  btnWA.addEventListener("click", () => {
    const val = area.value.trim();
    enviarWhatsApp(val);
    registrarRespuesta(val);
  });

  const btnTG = document.createElement("button");
  btnTG.type = "button";
  btnTG.className = "btn-tg";
  btnTG.textContent = "Telegram";
  btnTG.addEventListener("click", () => {
    const val = area.value.trim();
    enviarTelegram(val);
    registrarRespuesta(val);
  });

  const btnShare = document.createElement("button");
  btnShare.type = "button";
  btnShare.textContent = "Compartir";
  btnShare.addEventListener("click", () => {
    const val = area.value.trim();
    compartirNativo(val);
    registrarRespuesta(val);
  });

  const btnUsado = document.createElement("button");
  btnUsado.type = "button";
  btnUsado.className = "btn-usado";
  btnUsado.textContent = "✅ Usé este";
  btnUsado.addEventListener("click", () => {
    registrarRespuesta(area.value);
  });

  cont.append(btnCopiar, btnWA, btnTG, btnShare, btnUsado);
  t.appendChild(cont);

  return t;
}

formulario.addEventListener("submit", async (e) => {
  e.preventDefault();

  const texto = incoming.value.trim();
  const rawChat = chatContext.value.trim();

  if (!texto) {
    mostrarEstado("Pega el mensaje recibido o espera uno de MacroDroid.", true);
    return;
  }

  agregarAMemoria(`Contacto: ${texto}`);

  btnGenerar.disabled = true;
  resultados.replaceChildren();
  mostrarEstado("Generando...");

  const chatRecortado = rawChat.length > 15000 ? rawChat.slice(-15000) : rawChat;

  try {
    const res = await fetch("/api/assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        incoming: texto,
        contacto: contacto.value.trim(),
        situation: situation.value.trim(),
        goal: goal.value.trim(),
        tone: tone.value,
        n: Number(n.value),
        teach: teach.checked,
        explain: explain.checked,
        research: research.checked,
        modoChivo: modoChivo.checked,
        chatContext: chatRecortado,
        memoriaTemporal,
      }),
    });

    const datos = await res.json();
    if (!res.ok) throw new Error(datos.error || "Error desconocido.");

    if (datos.analysis) {
      resultados.appendChild(tarjeta("Análisis de la situación", datos.analysis));
    }

    (datos.drafts || []).forEach((b, i) => {
      resultados.appendChild(tarjetaBorrador(b, i));
    });

    if (datos.lesson) {
      resultados.appendChild(tarjeta("🎓 Cómo responder bien aquí", datos.lesson, null, "leccion"));
    }

    if (datos.explanation) {
      resultados.appendChild(tarjeta("Por qué funciona", datos.explanation));
    }

    if (Array.isArray(datos.sources) && datos.sources.length) {
      const ul = document.createElement("ul");
      ul.className = "fuentes";
      datos.sources.forEach((s) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = s.url;
        a.target = "_blank";
        a.textContent = s.title || s.url;
        li.appendChild(a);
        ul.appendChild(li);
      });
      resultados.appendChild(tarjeta("Fuentes consultadas", null, ul));
    }

    incoming.value = "";
    mostrarEstado("Listo. Edita, copia o envía; tu respuesta se guarda para el siguiente mensaje.");
  } catch (err) {
    mostrarEstado(err.message || "No se pudo generar.", true);
  } finally {
    btnGenerar.disabled = false;
  }
});

const CHAT_STORAGE_KEY = "asistente_chat_context_v7";
const MEMORIA_STORAGE_KEY = "asistente_memoria_temporal_v7";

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

const mediaFile = document.getElementById("mediaFile");
const mediaPreview = document.getElementById("mediaPreview");

const memoriaDisplay = document.getElementById("memoriaDisplay");
const btnLimpiarMemoria = document.getElementById("btnLimpiarMemoria");

let memoriaTemporal = localStorage.getItem(MEMORIA_STORAGE_KEY) || "";
let mediaData = null;
let lastInboxId = 0;
let inboxInicializado = false;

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
  const limpio = linea.trim();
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

if (localStorage.getItem(CHAT_STORAGE_KEY) && chatContext) {
  chatContext.value = localStorage.getItem(CHAT_STORAGE_KEY);
}
actualizarMemoriaDisplay();

// --- CHAT BASE (SOLO UNA VEZ) ---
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
      alert("Chat base guardado. Ya no necesitas volver a subirlo cada vez.");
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

// --- MULTIMEDIA ---
if (mediaFile) {
  mediaFile.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) {
      mediaData = null;
      mediaPreview.replaceChildren();
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      alert("El archivo supera los 20 MB.");
      mediaFile.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(",")[1];
      mediaData = { base64, mime: file.type, name: file.name };

      mediaPreview.replaceChildren();
      const box = document.createElement("div");
      box.className = "media-item";

      if (file.type.startsWith("image/")) {
        const img = document.createElement("img");
        img.src = dataUrl;
        box.appendChild(img);
      } else if (file.type.startsWith("video/")) {
        const vid = document.createElement("video");
        vid.src = dataUrl;
        vid.controls = true;
        box.appendChild(vid);
      } else if (file.type.startsWith("audio/")) {
        const aud = document.createElement("audio");
        aud.src = dataUrl;
        aud.controls = true;
        box.appendChild(aud);
      }

      const btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "btn-mini";
      btnQuitar.textContent = "Quitar archivo";
      btnQuitar.addEventListener("click", () => {
        mediaData = null;
        mediaFile.value = "";
        mediaPreview.replaceChildren();
      });

      box.appendChild(btnQuitar);
      mediaPreview.appendChild(box);
    };
    reader.readAsDataURL(file);
  });
}

// --- POLLING BANDEJA (MACRODROID) ---
async function pollInbox() {
  try {
    const r = await fetch("/api/inbox");
    if (!r.ok) return;
    const d = await r.json();
    if (!d.inbox || !d.inbox.length) return;

    // En el primer poll tras cargar la página, marcamos lo ya existente como leído
    if (!inboxInicializado) {
      inboxInicializado = true;
      lastInboxId = d.inbox[d.inbox.length - 1].id;
      return;
    }

    const nuevos = d.inbox.filter((item) => item.id > lastInboxId);
    if (!nuevos.length) return;

    lastInboxId = nuevos[nuevos.length - 1].id;

    // Une todos los mensajes nuevos que llegaron en ráfaga
    const bloque = nuevos
      .map((x) => (x.text || "").trim())
      .filter(Boolean)
      .join("\n");

    if (bloque) {
      const actual = incoming.value.trim();
      incoming.value = actual ? `${actual}\n${bloque}` : bloque;
    }

    const ultimo = nuevos[nuevos.length - 1];
    if (contacto && !contacto.value.trim() && ultimo.from) {
      contacto.value = ultimo.from;
    }
  } catch {}
}

setInterval(pollInbox, 4000);
pollInbox();

// --- CHIPS ---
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
  const cont = document.createElement("div");
  cont.className = "acciones-borrador";

  const btnCopiar = document.createElement("button");
  btnCopiar.type = "button";
  btnCopiar.textContent = "Copiar";
  btnCopiar.addEventListener("click", async () => {
    await copiar(borrador);
    btnCopiar.textContent = "Copiado ✅";
    setTimeout(() => (btnCopiar.textContent = "Copiar"), 1200);
  });

  const btnWA = document.createElement("button");
  btnWA.type = "button";
  btnWA.className = "btn-wa";
  btnWA.textContent = "WhatsApp";
  btnWA.addEventListener("click", () => enviarWhatsApp(borrador));

  const btnTG = document.createElement("button");
  btnTG.type = "button";
  btnTG.className = "btn-tg";
  btnTG.textContent = "Telegram";
  btnTG.addEventListener("click", () => enviarTelegram(borrador));

  const btnShare = document.createElement("button");
  btnShare.type = "button";
  btnShare.textContent = "Compartir";
  btnShare.addEventListener("click", () => compartirNativo(borrador));

  const btnUsado = document.createElement("button");
  btnUsado.type = "button";
  btnUsado.className = "btn-usado";
  btnUsado.textContent = "✅ Usé este";
  btnUsado.addEventListener("click", () => {
    agregarAMemoria(`Yo: ${borrador}`);
    btnUsado.textContent = "Guardado ✅";
    btnUsado.disabled = true;
  });

  cont.append(btnCopiar, btnWA, btnTG, btnShare, btnUsado);
  return tarjeta(`Borrador ${i + 1}`, borrador, cont);
}

formulario.addEventListener("submit", async (e) => {
  e.preventDefault();

  let texto = incoming.value.trim();
  const rawChat = chatContext.value.trim();

  if (!texto && mediaData) {
    texto = "(Adjunto multimedia)";
  }

  if (!texto && !mediaData) {
    mostrarEstado("Pega el nuevo mensaje, adjunta un archivo o espera uno de MacroDroid.", true);
    return;
  }

  const etiquetaMedia = mediaData ? `[Multimedia ${mediaData.mime}] ` : "";
  agregarAMemoria(`Contacto: ${etiquetaMedia}${incoming.value.trim() || "(multimedia)"}`);

  btnGenerar.disabled = true;
  resultados.replaceChildren();
  mostrarEstado(mediaData ? "Analizando archivo y generando..." : "Generando...");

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
        media: mediaData,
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
    mediaData = null;
    mediaFile.value = "";
    mediaPreview.replaceChildren();

    mostrarEstado("Listo. Revisa, copia o envía con los botones.");
  } catch (err) {
    mostrarEstado(err.message || "No se pudo generar.", true);
  } finally {
    btnGenerar.disabled = false;
  }
});

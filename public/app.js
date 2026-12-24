const CHAT_STORAGE_KEY = "asistente_chat_context";
const MEMORIA_STORAGE_KEY = "asistente_memoria_temporal";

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

const chkMemoria = document.getElementById("chkMemoria");
const memoriaDisplay = document.getElementById("memoriaDisplay");
const btnLimpiarMemoria = document.getElementById("btnLimpiarMemoria");
let memoriaTemporal = sessionStorage.getItem(MEMORIA_STORAGE_KEY) || "";

let mediaData = null; // { base64, mime }

function actualizarMemoriaDisplay() {
  if (memoriaTemporal.trim() === "") {
    memoriaDisplay.textContent = "(Vacía)";
  } else {
    memoriaDisplay.textContent = memoriaTemporal;
    memoriaDisplay.scrollTop = memoriaDisplay.scrollHeight;
  }
}

btnLimpiarMemoria.addEventListener("click", () => {
  memoriaTemporal = "";
  sessionStorage.removeItem(MEMORIA_STORAGE_KEY);
  actualizarMemoriaDisplay();
});

if (localStorage.getItem(CHAT_STORAGE_KEY)) chatContext.value = localStorage.getItem(CHAT_STORAGE_KEY);
actualizarMemoriaDisplay();

// --- IMPORTAR CHAT BASE ---
chatFile.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 4.5 * 1024 * 1024) {
    alert("El archivo supera los 4.5 MB.");
    chatFile.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    chatContext.value = e.target.result;
    try { localStorage.setItem(CHAT_STORAGE_KEY, chatContext.value); } catch {}
    alert("Chat base importado.");
  };
  reader.readAsText(file);
});

chatContext.addEventListener("input", () => {
  try { localStorage.setItem(CHAT_STORAGE_KEY, chatContext.value); } catch {}
});

btnLimpiarChat.addEventListener("click", () => {
  if (confirm("¿Borrar historial base?")) {
    chatContext.value = "";
    chatFile.value = "";
    localStorage.removeItem(CHAT_STORAGE_KEY);
  }
});

// --- MULTIMEDIA (FOTO / AUDIO / VIDEO) ---
mediaFile.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) {
    mediaData = null;
    mediaPreview.replaceChildren();
    return;
  }

  // Límite práctico ~20MB para evitar colapsar Render gratis
  if (file.size > 20 * 1024 * 1024) {
    alert("El archivo multimedia supera los 20 MB. Usa uno más pequeño.");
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
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const a = document.createElement("textarea");
    a.value = texto;
    document.body.appendChild(a);
    a.select();
    document.execCommand("copy");
    a.remove();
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
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = `Copiar borrador ${i + 1}`;
  btn.addEventListener("click", async () => {
    await copiar(borrador);
    btn.textContent = "Copiado ✅";
    setTimeout(() => (btn.textContent = `Copiar borrador ${i + 1}`), 1200);
  });
  return tarjeta(`Borrador ${i + 1}`, borrador, btn);
}

formulario.addEventListener("submit", async (e) => {
  e.preventDefault();
  let texto = incoming.value.trim();
  const rawChat = chatContext.value.trim();

  // Si no hay texto pero hay multimedia, permitir enviar solo multimedia
  if (!texto && mediaData) {
    texto = "(Adjunto multimedia)";
  }

  // Auto-respuesta usando memoria o chat importado
  if (!texto && !mediaData) {
    if (memoriaTemporal) {
      const lineas = memoriaTemporal.split("\n").filter((l) => l.trim() !== "");
      texto = lineas.slice(-1)[0] || "";
    } else if (rawChat) {
      const lineas = rawChat.split("\n").filter((l) => l.trim() !== "");
      texto = lineas.slice(-4).join("\n");
    }
  }

  if (!texto && !mediaData) {
    mostrarEstado("Pega un mensaje, adjunta un archivo o importa un chat primero.", true);
    return;
  }

  // Guardar en memoria temporal
  if (chkMemoria.checked && (incoming.value.trim() !== "" || mediaData)) {
    const etiquetaMedia = mediaData ? `[Multimedia ${mediaData.mime}] ` : "";
    const entrada = `${etiquetaMedia}${incoming.value.trim()}`.trim();

    if (memoriaTemporal && !memoriaTemporal.endsWith("\n")) memoriaTemporal += "\n";
    memoriaTemporal += entrada;
    sessionStorage.setItem(MEMORIA_STORAGE_KEY, memoriaTemporal);
    actualizarMemoriaDisplay();

    incoming.value = "";
  }

  btnGenerar.disabled = true;
  resultados.replaceChildren();
  mostrarEstado(mediaData ? "Analizando archivo multimedia y generando..." : "Generando...");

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
        memoriaTemporal: memoriaTemporal,
        media: mediaData,
      }),
    });

    const datos = await res.json();
    if (!res.ok) throw new Error(datos.error || "Error desconocido.");

    if (datos.analysis) resultados.appendChild(tarjeta("Análisis de la situación", datos.analysis));
    (datos.drafts || []).forEach((b, i) => resultados.appendChild(tarjetaBorrador(b, i)));
    if (datos.lesson) resultados.appendChild(tarjeta("🎓 Cómo responder bien aquí", datos.lesson, null, "leccion"));
    if (datos.explanation) resultados.appendChild(tarjeta("Por qué funciona", datos.explanation));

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

    mostrarEstado("Listo. Revisa, copia y envía tú mismo.");
  } catch (err) {
    mostrarEstado(err.message || "No se pudo generar.", true);
  } finally {
    btnGenerar.disabled = false;
  }
});

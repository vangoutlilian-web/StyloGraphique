(() => {
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const editor = $("#editor");
const page = $("#page");
const tbTitle = $("#tb-title");
const stWords = $("#st-words");
const stSave = $("#st-save");
const LS_KEY = "stylographique.doc.v1";

const state = {
  docName: "Sans titre 1",
  dirty: false,
  autosave: true,
};

const blockMap = {
  "Normal": "p",
  "Titre 1": "h1",
  "Titre 2": "h2",
  "Titre 3": "h3",
  "Citation": "blockquote",
  "Code": "pre",
};

function esc(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function escRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function setTitle() {
  const t = `StyloGraphique — ${state.docName}${state.dirty ? " *" : ""}`;
  tbTitle.textContent = t;
  document.title = t;
}

function markDirty() {
  state.dirty = true;
  stSave.textContent = "Modifications non enregistrées";
  setTitle();
}

function markSaved() {
  state.dirty = false;
  const now = new Date().toLocaleTimeString("fr-FR");
  stSave.textContent = `Enregistré à ${now}`;
  setTitle();
}

function exec(cmd, val) {
  editor.focus();
  document.execCommand(cmd, false, val ?? null);
  afterEdit();
}

function afterEdit() {
  markDirty();
  updateToolbar();
  updateCounts();
}

/* ---------- Menus ---------- */

const menubar = $("#menubar");
let openMenu = null;

function closeMenus() {
  if (openMenu) {
    openMenu.classList.remove("open");
    openMenu = null;
  }
}

$$(".menu", menubar).forEach((m) => {
  const btn = $(".menu-btn", m);
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasOpen = m.classList.contains("open");
    closeMenus();
    if (!wasOpen) {
      m.classList.add("open");
      openMenu = m;
    }
  });
  m.addEventListener("mouseenter", () => {
    if (openMenu && openMenu !== m) {
      openMenu.classList.remove("open");
      m.classList.add("open");
      openMenu = m;
    }
  });
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".menu")) closeMenus();
});

/* ---------- Actions ---------- */

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function standaloneHtml() {
  return `<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n<title>${esc(state.docName)}</title>\n</head>\n<body>\n${editor.innerHTML}\n</body>\n</html>\n`;
}

function applyFontSize(pt) {
  editor.focus();
  document.execCommand("fontSize", false, "7");
  const px = Math.round((pt * 4) / 3);
  $$("font[size='7']", editor).forEach((f) => {
    const span = document.createElement("span");
    span.style.fontSize = px + "px";
    while (f.firstChild) span.appendChild(f.firstChild);
    f.replaceWith(span);
  });
  afterEdit();
}

const actions = {
  "new"() {
    if (state.dirty && confirm("Enregistrer le document actuel avant d'en créer un nouveau ?")) {
      actions.save();
    }
    editor.innerHTML = "";
    state.docName = "Sans titre 1";
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* stockage indisponible */ }
    markSaved();
    updateCounts();
    editor.focus();
  },

  "open"() {
    $("#file-input").click();
  },

  "save"() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        name: state.docName,
        html: editor.innerHTML,
        at: Date.now(),
      }));
    } catch (e) { /* stockage indisponible */ }
    markSaved();
  },

  "save-as"() {
    const name = prompt("Nom du fichier :", state.docName);
    if (!name) return;
    state.docName = name;
    download(name.replace(/\.html?$/i, "") + ".html", standaloneHtml(), "text/html");
    actions.save();
  },

  "download-html"() {
    download(state.docName.replace(/\.html?$/i, "") + ".html", standaloneHtml(), "text/html");
  },

  "download-txt"() {
    download(state.docName.replace(/\.html?$/i, "") + ".txt", editor.innerText, "text/plain");
  },

  "print"() {
    window.print();
  },

  async "paste"() {
    editor.focus();
    try {
      document.execCommand("paste");
    } catch (e) {
      try {
        const text = await navigator.clipboard.readText();
        document.execCommand("insertText", false, text);
      } catch (err) {
        alert("Collage bloqué par le navigateur : utilisez Ctrl+V directement.");
        return;
      }
    }
    afterEdit();
  },

  "find"() {
    const q = prompt("Rechercher :");
    if (!q) return;
    if (typeof window.find === "function") {
      if (!window.find(q)) alert("« " + q + " » introuvable.");
    } else {
      alert("Utilisez Ctrl+F du navigateur pour rechercher dans le document.");
    }
  },

  "replace"() {
    const q = prompt("Rechercher :");
    if (!q) return;
    const r = prompt("Remplacer par :", "");
    if (r === null) return;
    const re = new RegExp(escRegExp(q), "gi");
    let count = 0;
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const matches = node.nodeValue.match(re);
      if (matches) {
        count += matches.length;
        node.nodeValue = node.nodeValue.replace(re, r);
      }
    });
    if (count) afterEdit();
    alert(count ? `${count} remplacement(s) effectué(s).` : "Aucune occurrence trouvée.");
  },

  "insert-date"() {
    const d = new Date().toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
    exec("insertText", d);
  },

  "insert-table"() {
    const rows = parseInt(prompt("Nombre de lignes :", "3"), 10);
    const cols = parseInt(prompt("Nombre de colonnes :", "3"), 10);
    if (!rows || !cols || rows < 1 || cols < 1 || rows > 50 || cols > 20) {
      if (rows !== 0 && cols !== 0) alert("Valeurs invalides.");
      return;
    }
    let html = '<table><tbody>';
    for (let i = 0; i < rows; i++) {
      html += "<tr>";
      for (let j = 0; j < cols; j++) html += "<td><br></td>";
      html += "</tr>";
    }
    html += "</tbody></table>";
    exec("insertHTML", html);
  },

  "insert-special"() {
    $("#modal-backdrop").hidden = false;
  },

  "clear-format"() {
    exec("removeFormat");
    exec("unlink");
  },

  "word-count"() {
    const t = editor.innerText || "";
    const words = (t.trim().match(/\S+/g) || []).length;
    const chars = t.length;
    const charsNoSpace = t.replace(/\s/g, "").length;
    const paragraphs = $$("p, h1, h2, h3, li, blockquote, pre", editor).length;
    alert(
      `Statistiques du document « ${state.docName} »\n\n` +
      `Mots : ${words}\nCaractères (espaces compris) : ${chars}\n` +
      `Caractères (sans espaces) : ${charsNoSpace}\nBlocs de texte : ${paragraphs}`
    );
  },

  "zoom"(value) {
    const v = Number(value) || 100;
    $("#zoom").value = v;
    applyZoom();
  },

  "toggle-ruler"() {
    $("#ruler-wrap").classList.toggle("hidden");
    $$('.menu-item[data-action="toggle-ruler"]').forEach((b) => b.classList.toggle("checked"));
  },

  "toggle-statusbar"() {
    $("#statusbar").classList.toggle("hidden");
    $$('.menu-item[data-action="toggle-statusbar"]').forEach((b) => b.classList.toggle("checked"));
  },

  "toggle-autosave"() {
    state.autosave = !state.autosave;
    $$('.menu-item[data-action="toggle-autosave"]').forEach((b) => b.classList.toggle("checked", state.autosave));
  },

  "fullscreen"() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  },

  "about"() {
    alert(
      "StyloGraphique 1.0\n\n" +
      "Traitement de texte façon OpenOffice, 100 % local : aucun serveur, aucun compte.\n" +
      "Le document est enregistré automatiquement dans votre navigateur (stockage local)."
    );
  },
};

/* ---------- Dispatche des clics ---------- */

document.addEventListener("click", (e) => {
  const cmdEl = e.target.closest("[data-cmd]");
  if (cmdEl) {
    exec(cmdEl.dataset.cmd);
    closeMenus();
    return;
  }
  const actEl = e.target.closest("[data-action]");
  if (actEl) {
    const fn = actions[actEl.dataset.action];
    if (fn) {
      if (actEl.dataset.value !== undefined) fn(actEl.dataset.value);
      else fn();
    }
    closeMenus();
  }
});

/* ---------- Raccourcis clavier ---------- */

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeMenus();
    $("#modal-backdrop").hidden = true;
    return;
  }
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === "s") {
    e.preventDefault();
    if (e.shiftKey) actions["save-as"](); else actions.save();
  } else if (k === "n") {
    e.preventDefault();
    actions.new();
  } else if (k === "o") {
    e.preventDefault();
    actions.open();
  } else if (k === "f") {
    e.preventDefault();
    actions.find();
  } else if (k === "h") {
    e.preventDefault();
    actions.replace();
  } else if (k === "m") {
    e.preventDefault();
    actions["clear-format"]();
  }
});

/* ---------- Barre d'outils : états et sélections ---------- */

const stateCmds = [
  "bold", "italic", "underline", "strikeThrough", "superscript", "subscript",
  "insertUnorderedList", "insertOrderedList",
  "justifyLeft", "justifyCenter", "justifyRight", "justifyFull",
];

const reverseBlockMap = Object.fromEntries(
  Object.entries(blockMap).map(([k, v]) => [v, k])
);

function updateToolbar() {
  $$("[data-cmd]").forEach((b) => {
    const c = b.dataset.cmd;
    if (!stateCmds.includes(c)) return;
    let on = false;
    try { on = document.queryCommandState(c); } catch (e) { /* non supporté */ }
    b.classList.toggle("active", !!on);
  });

  try {
    const block = (document.queryCommandValue("formatBlock") || "").toLowerCase();
    $("#style-select").value = reverseBlockMap[block] || "Normal";
  } catch (e) { /* ignore */ }

  const sel = window.getSelection();
  if (sel.rangeCount) {
    const node = sel.anchorNode;
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (el && editor.contains(el)) {
      const cs = getComputedStyle(el);
      const pt = Math.round(parseFloat(cs.fontSize) * 0.75);
      const sizeSel = $("#size-select");
      if ([...sizeSel.options].some((o) => Number(o.value) === pt)) sizeSel.value = String(pt);
      const family = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      const fontSel = $("#font-select");
      if ([...fontSel.options].some((o) => o.value === family)) fontSel.value = family;
    }
  }
}

document.addEventListener("selectionchange", updateToolbar);

$("#style-select").addEventListener("change", (e) => {
  exec("formatBlock", blockMap[e.target.value] || "p");
});

$("#font-select").addEventListener("change", (e) => {
  exec("fontName", e.target.value);
});

$("#size-select").addEventListener("change", (e) => {
  applyFontSize(Number(e.target.value));
});

$("#line-spacing").addEventListener("change", (e) => {
  editor.style.lineHeight = e.target.value;
  markDirty();
});

$("#font-color").addEventListener("input", (e) => {
  $("#font-color-bar").style.background = e.target.value;
  exec("foreColor", e.target.value);
});

$("#hilite-color").addEventListener("input", (e) => {
  $("#hilite-color-bar").style.background = e.target.value;
  editor.focus();
  if (!document.execCommand("hiliteColor", false, e.target.value)) {
    document.execCommand("backColor", false, e.target.value);
  }
  afterEdit();
});

/* ---------- Compteur de mots ---------- */

function updateCounts() {
  const t = editor.innerText || "";
  const words = (t.trim().match(/\S+/g) || []).length;
  const chars = t.length;
  const charsNoSpace = t.replace(/\s/g, "").length;
  stWords.textContent = `Mots : ${words} | Caractères : ${chars} (${charsNoSpace} sans espaces)`;
}

/* ---------- Zoom ---------- */

function applyZoom() {
  const v = Number($("#zoom").value) || 100;
  page.style.zoom = v / 100;
  $("#zoom-val").textContent = `${v} %`;
}

$("#zoom").addEventListener("input", applyZoom);

/* ---------- Règle ---------- */

function buildRuler() {
  const r = $("#ruler");
  r.innerHTML = "";
  for (let half = 0; half <= 42; half++) {
    const cm = half / 2;
    const tick = document.createElement("div");
    tick.className = "tick" + (half % 2 === 0 ? " major" : "");
    tick.style.left = (cm / 21) * 100 + "%";
    r.appendChild(tick);
    if (half % 2 === 0 && cm < 21) {
      const num = document.createElement("span");
      num.className = "num";
      num.style.left = (cm / 21) * 100 + "%";
      num.textContent = cm;
      r.appendChild(num);
    }
  }
}

window.addEventListener("resize", buildRuler);

/* ---------- Fichier / ouverture ---------- */

$("#file-input").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const text = await f.text();
  if (/\.html?$/i.test(f.name)) {
    editor.innerHTML = text;
  } else {
    editor.innerHTML = text
      .split(/\r?\n/)
      .map((l) => esc(l) || "&nbsp;")
      .join("<br>");
  }
  state.docName = f.name.replace(/\.[^.]+$/, "");
  markDirty();
  updateCounts();
  updateToolbar();
  e.target.value = "";
});

/* ---------- Caractères spéciaux ---------- */

const SPECIAL_CHARS =
  "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØŒÙÚÛÜÝŸàáâãäåæçèéêëìíîïñòóôõöøœùúûüýÿ" +
  "©®™€£¥¢§¶†‡•…‰–—«»‹›“”‘’‚„°±×÷¼½¾µªºß¿¡" +
  "αβγδεζηθικλμνξπρστυφχψωΓΔΘΛΞΠΣΦΨΩ←↑→↓↔√∞≈≠≤≥∫∂∑∏π";

(function buildCharGrid() {
  const grid = $("#char-grid");
  [...SPECIAL_CHARS].forEach((ch) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = ch;
    b.title = `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
    b.addEventListener("click", () => {
      editor.focus();
      document.execCommand("insertText", false, ch);
      afterEdit();
    });
    grid.appendChild(b);
  });
})();

$("#modal-close").addEventListener("click", () => {
  $("#modal-backdrop").hidden = true;
});
$("#modal-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.hidden = true;
});

/* ---------- Barre de titre ---------- */

$("#tb-min").addEventListener("click", () => {
  document.body.classList.add("minimized");
  $("#restore-chip").hidden = false;
});
$("#restore-chip").addEventListener("click", () => {
  document.body.classList.remove("minimized");
  $("#restore-chip").hidden = true;
});
$("#tb-max").addEventListener("click", () => actions.fullscreen());
$("#tb-close").addEventListener("click", () => {
  if (confirm("Fermer StyloGraphique ? (pensez à enregistrer avec Ctrl+S)")) {
    actions.save();
    window.close();
    setTimeout(() => location.reload(), 300);
  }
});

/* ---------- Saisie / autosave ---------- */

let autosaveTimer = null;

editor.addEventListener("input", () => {
  markDirty();
  updateCounts();
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    if (state.autosave) actions.save();
  }, 2000);
});

/* ---------- Initialisation ---------- */

try {
  document.execCommand("defaultParagraphSeparator", false, "p");
} catch (e) { /* ignore */ }

try {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) {
    const d = JSON.parse(raw);
    if (d && d.html) {
      editor.innerHTML = d.html;
      state.docName = d.name || "Sans titre 1";
      stSave.textContent = "Document restauré (enregistrement automatique)";
    }
  }
} catch (e) { /* stockage indisponible */ }

buildRuler();
setTitle();
updateCounts();
updateToolbar();
applyZoom();

})();

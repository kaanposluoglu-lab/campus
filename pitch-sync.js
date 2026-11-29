/* Campus · lecture des compétences Pitch (lancé par le favori « Actualiser Campus »).
   Tourne sur pitch-icam.rima1.fr avec ta session : il lit les mêmes données que Pitch affiche
   et les envoie seulement à l'appli Campus (kaanposluoglu-lab.github.io). Rien n'est stocké ailleurs. */
(function () {
  var CAMPUS = "https://kaanposluoglu-lab.github.io";
  var old = document.getElementById("campus-sync"); if (old) old.remove();
  var box = document.createElement("div");
  box.id = "campus-sync";
  box.style.cssText = "position:fixed;z-index:2147483647;right:16px;bottom:16px;left:16px;max-width:380px;margin-left:auto;background:#12151d;color:#e9ecf4;border:1px solid #262c3c;border-radius:16px;padding:16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5)";
  document.body.appendChild(box);
  function show(html) { box.innerHTML = '<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px"><b style="background:#8b6cff;color:#fff;border-radius:8px;padding:2px 8px">Campus</b><span style="flex:1"></span><button id="cs-x" style="all:unset;cursor:pointer;color:#8b93a7;font-size:18px">×</button></div>' + html; document.getElementById("cs-x").onclick = function () { box.remove(); }; }
  var btn = 'style="all:unset;cursor:pointer;display:inline-block;margin-top:10px;background:#8b6cff;color:#fff;font-weight:700;border-radius:12px;padding:10px 16px"';

  if (location.hostname !== "pitch-icam.rima1.fr") { show("Ouvre d'abord <b>Pitch</b> (pitch-icam.rima1.fr), connecté avec ton compte ICAM, puis reclique sur le favori."); return; }

  function J(u) { return fetch(u, { credentials: "include", headers: { Accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); var ct = r.headers.get("content-type") || ""; if (ct.indexOf("json") < 0) throw new Error("login"); return r.json(); }); }
  function sem(c) { return String(c || "").replace(/^P_/, "").replace("_", ".").replace(/^bp/i, "BP").toUpperCase(); }
  function pool(items, n, fn, tick) { var i = 0, done = 0; return Promise.all(Array.from({ length: n }, function () { return (function next() { if (i >= items.length) return Promise.resolve(); var k = i++; return fn(items[k]).catch(function () { }).then(function () { done++; tick(done); return next(); }); })(); })); }

  var data;
  show("Lecture de tes compétences sur Pitch…<div id='cs-p' style='color:#8b93a7;font-size:12.5px;margin-top:4px'>Préparation</div>");
  function prog(t) { var e = document.getElementById("cs-p"); if (e) e.textContent = t; }

  J("/api/Program?culture=fr-fr").then(function (progs) {
    var P = progs && progs[0]; if (!P) throw new Error("programme");
    var V = "ProgramCode=" + encodeURIComponent(P.ProgramCode) + "&VersionCode=" + encodeURIComponent(P.VersionCode) + "&culture=fr-fr";
    return J("/api/SkillBlock?" + V + "&simpleversion=false").then(function (blocks) {
      var list = [];
      return Promise.all(blocks.map(function (b) {
        return J("/api/LearningGoal?BlockCode=" + encodeURIComponent(b.Code) + "&Graph=Bar&" + V).then(function (ras) {
          list.push({ code: b.Code, title: String(b.Title || "").replace(/^C\d+\s*:\s*/, ""), acquis: b.A, nonAcquis: b.NA, cible: b.PctMinAcq, ra: ras.map(function (r) { return { code: r.LGCode, title: r.LGTitle, pct: r.NBLO_A, na: r.NBLO_NA, min: r.LGMinPct, sem: (r.ProgramList || []).map(function (p) { return sem(p.ProgramCode); }) }; }) });
        });
      })).then(function () {
        list.sort(function (a, b) { return a.code < b.code ? -1 : 1; });
        var allRA = []; list.forEach(function (b) { b.ra.forEach(function (r) { allRA.push([b.code, r]); }); });
        return pool(allRA, 6, function (x) {
          return J("/api/LearningGoal?" + V + "&BlockCode=" + encodeURIComponent(x[0]) + "&LGCode=" + encodeURIComponent(x[1].code) + "&Graph=Bar").then(function (los) {
            x[1].aa = los.map(function (l) { return { code: l.Code, title: l.Title, pct: l.NBLO_A, na: l.NBLO_NA, min: l.MinPrgPct, sem: (l.ProgramList || []).map(function (p) { return sem(p.ProgramCode); }) }; });
          });
        }, function (d) { prog("Sous-compétences : " + d + "/" + allRA.length); }).then(function () {
          var allAA = []; allRA.forEach(function (x) { (x[1].aa || []).forEach(function (a) { allAA.push([x[1], a]); }); });
          return pool(allAA, 6, function (x) {
            return J("/api/locdetail?ParentProgramCode=" + encodeURIComponent(P.ProgramCode) + "&LGCode=" + encodeURIComponent(x[0].code) + "&LOCode=" + encodeURIComponent(x[1].code) + "&culture=fr-fr").then(function (tr) {
              x[1].crit = tr.map(function (t) { return { t: t.TraitTitle, m: t.Mandatory || undefined, ev: (t.CourseList || []).map(function (c) { return [sem(c.ProgramTitle), c.Title, c.CourseStatus, c.CourseNote || ""]; }) }; });
            });
          }, function (d) { prog("Critères : " + d + "/" + allAA.length); }).then(function () {
            var miss = allAA.filter(function (x) { return !x[1].crit; }).length;
            data = { updated: new Date().toISOString(), start: (P.DateFrom || "").slice(0, 10), program: P.ProgramCode, list: list };
            show("<b>C'est lu ✓</b><div style='color:#8b93a7;font-size:12.5px;margin-top:4px'>" + list.length + " compétences, " + allRA.length + " sous-compétences, " + allAA.length + " apprentissages" + (miss ? " (" + miss + " sans détail, réessaie plus tard si besoin)" : "") + ".</div><button id='cs-send' " + btn + ">Envoyer à Campus</button><div style='margin-top:10px;font-size:12.5px;color:#8b93a7'>Campus n'a rien reçu ? <button id='cs-copy' style='all:unset;cursor:pointer;color:#22d3ee;text-decoration:underline'>Copier les données</button> puis colle-les dans Campus (Études → Compétences → Actualiser).</div>");
            document.getElementById("cs-send").onclick = send;
            document.getElementById("cs-copy").onclick = copy;
          });
        });
      });
    });
  }).catch(function (e) {
    show(String(e.message) === "login" || /HTTP 40[13]/.test(e.message) ? "Tu n'es pas connecté à Pitch. Connecte-toi avec ton compte ICAM, puis reclique sur le favori." : "Pitch n'a pas répondu comme prévu (" + e.message + "). Réessaie dans un moment.");
  });

  function copy() {
    var txt = JSON.stringify({ campusSkills: data });
    var done = function () { var b = document.getElementById("cs-copy"); if (b) b.textContent = "Copié ✓"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
    function fallback() { var t = document.createElement("textarea"); t.value = txt; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); done(); } catch (e) { } t.remove(); }
  }
  var win, timer;
  function send() {
    win = window.open(CAMPUS + "/campus/?pitch=" + Date.now() + "#pitch", "campus");
    if (!win) { show("Ton navigateur a bloqué l'ouverture de Campus. Autorise les fenêtres pour Pitch puis reclique.<button id='cs-send' " + btn + ">Réessayer</button>"); document.getElementById("cs-send").onclick = send; return; }
    show("Envoi à Campus…");
    clearTimeout(timer);
    timer = setTimeout(function () { show("Campus n'a pas répondu. Vérifie que l'onglet Campus s'est bien ouvert.<button id='cs-send' " + btn + ">Réessayer</button>"); document.getElementById("cs-send").onclick = send; }, 20000);
  }
  window.addEventListener("message", function (ev) {
    if (ev.origin !== CAMPUS || !data || ev.source !== win) return;
    if (ev.data && ev.data.type === "campus-ready") win.postMessage({ type: "campus-skills", skills: data }, CAMPUS);
    if (ev.data && ev.data.type === "campus-ok") { clearTimeout(timer); show("<b>Campus est à jour ✓</b><div style='color:#8b93a7;font-size:12.5px;margin-top:4px'>Tu peux fermer ce message.</div>"); }
  });
})();

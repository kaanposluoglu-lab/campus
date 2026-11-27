// Relais pour l'appli Campus ICAM — à coller dans un Worker Cloudflare.
// Il va chercher les calendriers Hyperplanning et Moodle pour l'appli,
// et refuse tout autre site (pour que personne ne puisse s'en servir pour autre chose).

const SITES_AUTORISES = ["planning.icam.fr", "moodle.icam.fr"];
const APPLI = "https://kaanposluoglu-lab.github.io";

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": APPLI,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const cible = new URL(request.url).searchParams.get("url");
    let url;
    try { url = new URL(cible); } catch { return new Response("Paramètre url manquant", { status: 400, headers: cors }); }
    if (url.protocol !== "https:" || !SITES_AUTORISES.includes(url.hostname)) {
      return new Response("Site non autorisé", { status: 403, headers: cors });
    }

    const rep = await fetch(url.toString(), {
      method: request.method,
      headers: request.method === "POST" ? { "Content-Type": request.headers.get("Content-Type") || "" } : {},
      body: request.method === "POST" ? await request.text() : undefined,
    });
    const h = new Headers(cors);
    h.set("Content-Type", rep.headers.get("Content-Type") || "text/plain; charset=utf-8");
    h.set("Cache-Control", "no-store");
    return new Response(rep.body, { status: rep.status, headers: h });
  },
};

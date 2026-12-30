import { account, currentUser, reply } from "./auth.js";

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const SYSTEM = "Bạn là huấn luyện viên thể chất cho học sinh, sinh viên. Chỉ trả lời về tập luyện, thể thao, sức khỏe và ăn uống lành mạnh, bằng tiếng Việt. Không khuyên nhịn ăn, ăn kiêng khắc nghiệt hay dùng chất giảm cân, tăng cơ.";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.headers.get("Origin") !== url.origin) return reply({ error: "origin" }, 403);
    let body = {};
    try {
      if (request.method !== "GET") {
        const raw = await request.text();
        if (raw.length > 200000) return reply({ error: "too_large" }, 413);
        body = JSON.parse(raw || "{}") || {};
      }
    } catch { return reply({ error: "bad_request" }, 400); }
    if (url.pathname !== "/api/ai") {
      try { return await account(request, env, url.pathname, body); }
      catch (e) { console.error(e); return reply({ error: "server" }, 500); }
    }
    if (request.method !== "POST") return reply({ error: "method" }, 405);
    if (!await currentUser(request, env)) return reply({ error: "login" }, 401);
    let messages;
    try {
      if (JSON.stringify(body).length > 20000) return reply({ error: "too_large" }, 413);
      messages = body.messages
        .filter(m => ["user", "assistant"].includes(m.role) && typeof m.content === "string")
        .slice(-12).map(m => ({ role: m.role, content: m.content }));
      if (!messages.length) throw new Error("empty");
    } catch { return reply({ error: "bad_request" }, 400); }
    try {
      const out = await env.AI.run(MODEL, { messages: [{ role: "system", content: SYSTEM }, ...messages], max_tokens: 1800 });
      const text = typeof out.response === "string" ? out.response : JSON.stringify(out.response);
      return reply({ text });
    } catch (e) {
      console.error(e);
      return reply({ error: "ai_failed" }, 503);
    }
  }
};

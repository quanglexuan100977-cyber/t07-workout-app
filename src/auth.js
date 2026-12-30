// Tài khoản và đồng bộ dữ liệu (Cloudflare D1).
// Trình duyệt đã băm mật khẩu bằng PBKDF2; máy chủ chỉ lưu SHA-256(salt + khóa đó).
const DAY = 86400000, SESSION_DAYS = 30;
export const reply = (body, status = 200, headers) => Response.json(body, { status, headers });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const cookie = (value, age) => ({ "Set-Cookie": `sid=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
const token = request => /(?:^|;\s*)sid=([0-9a-f]{64})/.exec(request.headers.get("Cookie") || "")?.[1];

let ready;
function init(db) {
  ready ||= db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, data TEXT, fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL)")
  ]).catch(e => { ready = null; throw e; });
  return ready;
}

export async function currentUser(request, env) {
  const t = token(request);
  if (!t) return null;
  await init(env.DB);
  const row = await env.DB.prepare("SELECT username FROM sessions WHERE id=? AND expires>?").bind(await sha(t), Date.now()).first();
  return row?.username || null;
}

async function newSession(env, username) {
  const t = random();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires<?").bind(Date.now()),
    env.DB.prepare("INSERT INTO sessions(id,username,expires) VALUES(?,?,?)").bind(await sha(t), username, Date.now() + SESSION_DAYS * DAY)
  ]);
  return reply({ username }, 200, cookie(t, SESSION_DAYS * 86400));
}

export async function account(request, env, path, body) {
  await init(env.DB);
  const db = env.DB, method = request.method;

  if (method === "POST" && (path === "/api/register" || path === "/api/login")) {
    const username = String(body.username || "").toLowerCase(), key = String(body.key || "");
    if (!/^[a-z0-9_.]{3,30}$/.test(username) || !/^[0-9a-f]{64}$/.test(key)) return reply({ error: "bad_request" }, 400);
    if (path === "/api/register") {
      const salt = random();
      const r = await db.prepare("INSERT OR IGNORE INTO users(username,salt,hash) VALUES(?,?,?)").bind(username, salt, await sha(salt + key)).run();
      return r.meta.changes ? newSession(env, username) : reply({ error: "taken" }, 409);
    }
    const u = await db.prepare("SELECT salt,hash,fails,lock_until FROM users WHERE username=?").bind(username).first();
    if (u && u.lock_until > Date.now()) return reply({ error: "locked" }, 429);
    if (!u || await sha(u.salt + key) !== u.hash) {
      if (u) {
        const fails = u.fails + 1;
        await db.prepare("UPDATE users SET fails=?, lock_until=? WHERE username=?").bind(fails % 5, fails >= 5 ? Date.now() + 15 * 60000 : 0, username).run();
      }
      return reply({ error: "wrong" }, 401);
    }
    await db.prepare("UPDATE users SET fails=0, lock_until=0 WHERE username=?").bind(username).run();
    return newSession(env, username);
  }

  if (method === "POST" && path === "/api/logout") {
    const t = token(request);
    if (t) await db.prepare("DELETE FROM sessions WHERE id=?").bind(await sha(t)).run();
    return reply({}, 200, cookie("", 0));
  }

  const username = await currentUser(request, env);
  if (!username) return reply({ error: "login" }, 401);
  if (path === "/api/data" && method === "GET") {
    const u = await db.prepare("SELECT data FROM users WHERE username=?").bind(username).first();
    return reply({ username, data: u?.data ? JSON.parse(u.data) : null });
  }
  if (path === "/api/data" && method === "PUT") {
    // chỉ nhận dữ liệu của đúng tài khoản đang đăng nhập
    if (body.username !== username || !body.data || typeof body.data !== "object") return reply({ error: "bad_request" }, 400);
    await db.prepare("UPDATE users SET data=? WHERE username=?").bind(JSON.stringify(body.data), username).run();
    return reply({ ok: true });
  }
  return reply({ error: "not_found" }, 404);
}

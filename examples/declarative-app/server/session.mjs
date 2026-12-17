import { failure } from "./account.mjs";

export async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) failure(413);
    chunks.push(chunk);
  }
  try { return new TextDecoder("utf-8", {fatal:true}).decode(Buffer.concat(chunks)); }
  catch { failure(400); }
}

function cookieName(req, space) {
  return space.login ? "trail_" + req.socket.localPort : "guide";
}

function handle(req, space) {
  const prefix = cookieName(req,space) + "=";
  const cookie = req.headers.cookie?.split("; ").find(entry => entry.startsWith(prefix))?.slice(prefix.length);
  const bearer = req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
  return req.headers.authorization ? bearer : cookie;
}

export function sessionUser(req,space) {
  return space.identify(handle(req,space));
}

export async function sessionPage(req, res, space, user, home, send) {
  const redirect = (token, location) => {
    res.setHeader("Set-Cookie", cookieName(req,space) + "=" + token + "; Path=/; HttpOnly; SameSite=Strict" + (token ? "" : "; Max-Age=0"));
    res.writeHead(303, { Location: location });
    res.end();
  };
  if (req.method === "POST") {
    if (req.headers["content-type"] !== "application/x-www-form-urlencoded") failure(415);
    const params = new URLSearchParams(await body(req));
    if (params.has("logout")) {
      space.logout?.(handle(req,space));
      return redirect("", "/session");
    }
    if (space.login) return redirect(await space.login(params.get("email"),params.get("password")),home);
    const token = params.get("code");
    if (!space.identify(token)) failure(403);
    return redirect(token, home);
  }
  if (req.method !== "GET") failure(405);
  const form = user ? '<a href="' + home + '">Open my account</a><button name="logout">Sign out</button>'
    : space.login ? '<label>Email<input type="email" name="email" autocomplete="username" required></label><label>Password<input type="password" name="password" autocomplete="current-password" required></label><button>Sign in</button>'
    : '<label>Local access code<input type="password" name="code" autocomplete="off" required></label><button>Sign in</button>';
  send(200, "text/html", `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Account</title><style>body{margin:10vh auto;max-width:26rem;padding:20px;background:#f3f2ea;color:#163d35;font:16px system-ui}
    form{padding:2rem;border-radius:16px;background:#fffef9}button,input{box-sizing:border-box;display:block;width:100%;padding:12px;margin:12px 0;border:1px solid #cad4c9;border-radius:10px;font:inherit}
    button{background:#145948;color:white;cursor:pointer}a{color:#145948}</style>
    <form method="post"><h1>Account</h1>${form}</form></html>`);
}

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

/* -------- 可选：若未来想切回官方，只要恢复 env 即可 -------- */
const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY") ?? "";
const USE_OFFICIAL     = !!DEEPSEEK_API_KEY;

/* -------- 免 Key 的 EdgeOne 端点（DeepSeek R1 + V3） -------- */
const EDGEONE_BASE = "https://deepseek-r1-edge.edgeone.app"; // 也可换成你自己部署的域名
/* ----------------------------------------------------------- */

const BASE = USE_OFFICIAL ? "https://api.deepseek.com" : EDGEONE_BASE;

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8" },
    ...init,
  });
}

async function proxyChat(req: Request): Promise<Response> {
  const payload = await req.json();

  if (!["deepseek-chat", "deepseek-reasoner"].includes(payload.model)) {
    return json({ error: { message: "Unsupported model." } }, { status: 400 });
  }

  /* ---------- 只有在官方通道时才加授权头 ---------- */
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (USE_OFFICIAL) headers.authorization = `Bearer ${DEEPSEEK_API_KEY}`;

  const resp = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  return new Response(resp.body, {
    status: resp.status,
    headers: { "content-type": resp.headers.get("content-type") ?? "application/json" },
  });
}

serve((req) => {
  const { pathname } = new URL(req.url);
  if (pathname === "/v1/models" && req.method === "GET") {
    return json({
      object: "list",
      data: [
        { id: "deepseek-reasoner", object: "model", created: 1716854400, owned_by: "DeepSeek-R1" },
        { id: "deepseek-chat",     object: "model", created: 1711497600, owned_by: "DeepSeek-V3" },
      ],
    });
  }
  if (pathname === "/v1/chat/completions" && req.method === "POST") {
    return proxyChat(req);
  }
  return new Response("Not Found", { status: 404 });
});

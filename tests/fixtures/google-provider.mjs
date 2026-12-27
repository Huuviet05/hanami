import { randomUUID } from "node:crypto";

// Auth Emulator doesn't implement createAuthUri for federated providers. Only emulate
// the OAuth handoff in the Playwright server. Firebase still handles signInWithIdp and lookup.
if (process.env.FIREBASE_PROJECT_ID !== "demo-hanami" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099" ||
    process.env.APP_ORIGIN !== "http://127.0.0.1:3210") throw Error("Expected isolated Auth Emulator");

const direct = globalThis.fetch;
if (!process.env.HANAMI_YOUTUBE_TEST) {
  process.env.HANAMI_YOUTUBE_KEY = "youtube-demo";
  process.env.HANAMI_GEMINI_KEY = "gemini-demo";
}
const prefix = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:";
const attempts = new Map();
globalThis.fetch = async (input, options) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.startsWith("https://www.googleapis.com/youtube/v3/videos?")) {
    const id = new URL(url).searchParams.get("id");
    if (id === "longvideo01") return Response.json({items:[{id,
      status:{privacyStatus:"public",embeddable:true}, contentDetails:{duration:"PT13M35S"},
      snippet:{title:"Trò chuyện cuối tuần",liveBroadcastContent:"none"}
    }]});
    if (id === "abcdefghijk") return Response.json({items:[{id,
      status:{privacyStatus:"public",embeddable:true}, contentDetails:{duration:"PT15S"},
      snippet:{title:"Ngày mưa ở Nhật",liveBroadcastContent:"none"}
    }]});
    if (process.env.HANAMI_YOUTUBE_TEST !== "1" || id !== process.env.HANAMI_YOUTUBE_ID) return Response.json({items:[]});
  }
  if (url.startsWith("https://generativelanguage.googleapis.com/") && String(options?.body).includes("watch?v=longvideo01")) {
    const [{videoMetadata}]=JSON.parse(options.body).contents[0].parts;
    const offset=parseInt(videoMetadata.startOffset,10);
    const stamp=(s)=>new Date((offset+s)*1000).toISOString().slice(14,19);
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{
      text: JSON.stringify([{start:stamp(10),end:stamp(12),ja:"二人で三重県へ。",vi:"Hai người đến Mie.",readings:["三重県=みえけん"]}])
    }]}}]});
  }
  if (url.startsWith("https://generativelanguage.googleapis.com/") &&
      (process.env.HANAMI_YOUTUBE_TEST !== "1" || !String(options?.body).includes("watch?v=" + process.env.HANAMI_YOUTUBE_ID)))
    return Response.json({candidates:[{finishReason:"STOP", content:{parts:[{
      text: JSON.stringify([{start:"00:02.200",end:"00:05.000",ja:"今日は雨です。",vi:"Hôm nay trời mưa."}])
    }]}}]});
  if (!url.startsWith(prefix)) return direct(input, options);
  const method = url.slice(prefix.length).split("?")[0];
  if (!["createAuthUri", "signInWithIdp"].includes(method)) return direct(input, options);
  const body = await new Request(input, options).json();
  const invalid = () => Response.json({ error: { message: "INVALID_IDP_RESPONSE" } }, { status: 400 });
  if (method === "createAuthUri") {
    if (body.providerId !== "google.com" || body.authFlowType !== "CODE_FLOW" ||
        body.continueUri !== process.env.APP_ORIGIN + "/auth/google/callback") return invalid();
    const state = randomUUID();
    const sessionId = randomUUID();
    attempts.set(state, sessionId);
    const login = new URL("https://accounts.google.com/o/oauth2/auth");
    login.search = new URLSearchParams({ redirect_uri: body.continueUri, state, response_type: "code" });
    return Response.json({ providerId: "google.com", authUri: login.href, sessionId });
  }
  const callback = new URL(body.requestUri);
  const state = callback.searchParams.get("state");
  const code = callback.searchParams.get("code");
  if (!state || !attempts.has(state) || attempts.get(state) !== body.sessionId) return invalid();
  attempts.delete(state);
  if (code !== "approved" && code !== "unverified") return invalid();
  const claims = JSON.stringify({
    sub: "hanami-test-" + code, email: code === "approved" ? "test@example.invalid" : "unverified@example.invalid",
    email_verified: code === "approved",
  });
  const postBody = new URLSearchParams({ providerId: "google.com", id_token: claims }).toString();
  return direct(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestUri: body.requestUri, postBody, returnSecureToken: true }),
  });
};

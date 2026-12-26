export const betaOrigin = "https://hanami-nihongo.vercel.app";

// Only the operator's local app and this deployment may receive a test session.
export function learningOrigin(origin, database) {
  if (origin === "http://localhost:3000") return origin;
  if (origin === betaOrigin && database === "https://xhpdijlcdhuoyyinxwxj.supabase.co") return origin;
  throw Error("Tên miền hoặc cơ sở dữ liệu chưa được phép chạy kiểm thử học viên.");
}

// Hobby accepts 4.5 MB per request. Leave room for the multipart envelope.
export function uploadLimits(vercel: boolean) {
  return {
    audio: vercel ? 4 : 8,
    image: 4,
    data: vercel ? 4 : 10,
  };
}

export const uploadMB = uploadLimits(process.env.NEXT_PUBLIC_HANAMI_VERCEL === "1");

export function fileSizeError(bytes: number, limitMB: number) {
  return bytes > limitMB * 1024 * 1024
    ? `Tệp vượt giới hạn ${limitMB} MB. Hãy giảm dung lượng hoặc chia nhỏ dữ liệu trước khi tải lên.`
    : "";
}

export const importTooLarge =
  "Dữ liệu sau khi đọc vượt giới hạn gửi lên máy chủ. Hãy chia thành các tệp nhỏ hơn.";

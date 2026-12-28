// Only these app-defined messages may cross the YouTube error boundary.
export const videoMessages = {
  INCOMPLETE: "Chưa nhận đủ lời. Thử lại phần này hoặc dán bản chép lời.",
  NO_SPEECH: "Không nhận ra lời thoại tiếng Nhật. Thử video khác hoặc dán bản chép lời.",
  DUPLICATE_CUES: "Các câu bị trùng hoặc đảo mốc. Hãy thử tạo lại phần này.",
  CROWDED_CUES: "Các câu bị dồn mốc trong đoạn này. Hãy thử lại phần đang dở.",
  BAD_TIMING: "Lời dịch hoặc mốc thời gian chưa hợp lệ. Thử lại hoặc dán bản chép lời.",
  VIDEO_QUOTA: "Hết lượt miễn phí tạm thời. Thử lại sau hoặc dán bản chép lời.",
  VIDEO_READ: "Google chưa đọc được video này. Thử video khác hoặc dán bản chép lời.",
  VIDEO_PRIVATE: "Chọn video công khai, cho phép nhúng và đã kết thúc phát trực tiếp.",
  VIDEO_DURATION: "Chọn video có thời lượng từ 1 giây đến 30 phút.",
  VIDEO_ID: "Mã video không hợp lệ.",
  VIDEO_DISABLED: "Tạm ngưng tự tạo phụ đề. Bạn vẫn có thể dán bản chép lời.",
  EXPIRED: "Phiên tạo đã hết hạn. Hãy bắt đầu lại.",
  LIBRARY_FULL: "Kho đã đầy. Xóa bớt nguồn trước khi nhập.",
  REGION: "Khu vực này chưa hỗ trợ tạo lời miễn phí. Bạn có thể dán bản chép lời.",
  LIMIT: "Đang có yêu cầu hoặc đã hết lượt tạm thời. Thử lại sau ít phút.",
  GENERATE_FAILED: "Chưa tạo được phụ đề. Thử video ngắn hơn hoặc dán bản chép lời.",
} as const;
export type VideoIssue = keyof typeof videoMessages;

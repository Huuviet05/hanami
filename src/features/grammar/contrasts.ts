import type { GrammarEntry } from "./model";

// Keep each explanation attached to the exact example it refers to.
const contrasts: [string, string, string, string][] = [
  ["jlpt-n5-u02-007", "jlpt-n5-u02-008", "Dùng khi nói có một vật ở đâu đó. Trong câu này, thứ có trong vườn là cái ao.", "Dùng khi nói một người hoặc con vật đang ở đâu đó. Ở đây là con chó."],
  ["jlpt-n5-u03-002", "jlpt-n5-u03-003", "Nước là thứ được uống. Trợ từ đứng sau đối tượng của hành động.", "Cây cầu là nơi người nói đi qua. Trợ từ đứng sau địa điểm trên đường di chuyển."],
  ["jlpt-n5-u03-004", "jlpt-n5-u03-005", "Khu vườn là nơi diễn ra hoạt động. Thử hỏi “chơi ở đâu?”.", "Đũa là dụng cụ. Thử hỏi “ăn bằng gì?”."],
  ["jlpt-n5-u03-012", "jlpt-n4-u02-003", "Hành động kéo dài từ chín giờ đến năm giờ. Mốc cuối cho biết lúc dừng.", "Thứ Sáu là hạn nộp. Có thể nộp sớm hơn, miễn là kịp hạn."],
  ["jlpt-n5-u04-009", "jlpt-n5-u04-010", "Đọc sách trước, đi ngủ sau. Động từ chỉ việc đi ngủ giữ dạng từ điển.", "Ăn xong mới đi dạo. Động từ chỉ việc ăn dùng thể quá khứ ngắn."],
  ["jlpt-n5-u05-007", "jlpt-n4-u07-004", "Trời tự tối đi. Câu diễn tả sự thay đổi trạng thái.", "Người nghe chủ động vặn nhỏ âm lượng. Câu diễn tả việc làm thay đổi trạng thái."],
  ["jlpt-n5-u06-001", "jlpt-n5-u06-002", "Điều người nói muốn có là một vật. Ghép với danh từ chỉ vật đó.", "Điều người nói muốn làm là một hành động. Ghép với gốc động từ sau khi bỏ đuôi lịch sự."],
  ["jlpt-n5-u06-006", "jlpt-n5-u06-007", "Người nói hỏi xem mình có được ngồi không. Dùng khi xin phép.", "Câu nêu điều bị cấm. Ở đây người nghe không được bơi."],
  ["jlpt-n4-u01-001", "jlpt-n4-u01-003", "Người nói sắp đi ngủ. Hành động còn ở ngay phía trước.", "Người nói vừa tới ga. Hành động mới kết thúc."],
  ["jlpt-n4-u01-004", "jlpt-n4-u01-003", "Người nói cảm thấy mình mới chuyển nhà, dù việc đó diễn ra tháng trước.", "Người nói vừa tới ga đúng lúc đang nói. Nhấn mạnh thời điểm vừa hoàn tất."],
  ["jlpt-n4-u01-006", "jlpt-n4-u01-007", "Bản đồ được ai đó đặt sẵn trên bàn. Câu gợi ra việc chuẩn bị có chủ ý.", "Cửa sổ đang mở. Người nói chỉ mô tả trạng thái nhìn thấy."],
  ["jlpt-n4-u02-001", "jlpt-n4-u02-002", "Việc ở nhà bà kéo dài suốt kỳ nghỉ hè.", "Tuyết rơi vào một lúc nào đó trong khi người nói ngủ."],
  ["jlpt-n4-u03-006", "jlpt-n4-u03-007", "Người nói tự quyết định đi bộ về.", "Việc đến Osaka làm việc đã được sắp xếp. Câu không nhấn mạnh ai quyết định."],
  ["jlpt-n4-u03-009", "jlpt-n4-u03-010", "Tiết kiệm để đi du học. Người nói chủ động hướng tới mục đích đó.", "Ghi chú để khỏi quên. Trọng tâm là kết quả muốn đạt được."],
  ["jlpt-n4-u05-005", "jlpt-n4-u05-007", "Nhìn cành cây và đoán nó sắp gãy. Ghép với gốc động từ.", "Người nói thuật lại tin đã nghe về thời tiết. Giữ nguyên mệnh đề trước phần dẫn tin."],
  ["jlpt-n4-u09-002", "jlpt-n4-u09-003", "Anh trai là người tặng. Câu kể hành động của người cho hướng về phía mình.", "Người nhận là chủ thể được hiểu ngầm. Mẹ là người mà mình nhận sách từ đó."],
  ["jlpt-n4-u09-005", "jlpt-n4-u09-006", "Bạn là người chủ động giúp. Người nói được hưởng sự giúp đỡ.", "Người nói nhận được sự giúp đỡ của thầy cô. Câu đặt điểm nhìn ở người nhận."],
  ["jlpt-n3-u01-001", "jlpt-n3-u01-002", "Hãy uống trước khi đồ uống nguội. Cơ hội thực hiện hành động có giới hạn.", "Điện thoại reo đúng lúc cuộc họp đang diễn ra."],
  ["jlpt-n3-u03-003", "jlpt-n2-u01-012", "Cuốn sách đang đọc dở. Hành động đã bắt đầu nhưng chưa xong.", "Bánh mì vừa nướng xong. Nhấn mạnh độ mới sau khi hoàn tất."],
  ["jlpt-n3-u04-001", "jlpt-n3-u04-002", "Người nói cảm ơn bạn vì nhờ bạn mà kịp giờ.", "Sương mù là nguyên nhân khiến chuyến đi bị trễ. Người nói quy kết một kết quả bất lợi."],
  ["jlpt-n3-u06-007", "jlpt-n3-u06-008", "Cuốn sách phù hợp với người mới học, dù tác giả có thể viết cho nhiều đối tượng.", "Người viết chủ đích viết cho trẻ em ngay từ đầu."],
  ["jlpt-n3-u10-005", "jlpt-n3-u10-006", "Bỏ phiếu là phương thức chọn người đại diện. Thử hỏi “bằng cách nào?”.", "Sở thích thay đổi tùy người. Thử hỏi “khác nhau tùy vào điều gì?”."],
  ["jlpt-n3-u11-006", "jlpt-n3-u11-007", "Người nói bác bỏ cách suy diễn rằng mình ghét. Vẫn có thể có lý do khác.", "Người nói tin chắc không thể xong trong một ngày. Mức phủ định mạnh hơn."],
  ["jlpt-n2-u01-001", "jlpt-n2-u01-002", "Xác nhận nội dung trước rồi mới ký. Động từ đầu dùng thể quá khứ ngắn.", "Sức khỏe quan trọng trong công việc. Động từ dạng từ điển nêu phạm vi bàn đến."],
  ["jlpt-n2-u02-001", "jlpt-n1-u02-007", "Vừa xem bản đồ vừa đi. Hai hành động diễn ra song song.", "Biết là sai mà vẫn im lặng. Hai vế trái với điều người nghe mong đợi."],
  ["jlpt-n2-u05-001", "jlpt-n2-u05-002", "Nêu khả năng tai nạn có thể xảy ra. Dạng khẳng định cũng có cách đọc khác.", "Cảnh báo nguy cơ gây hiểu lầm. Thường đi với kết quả đáng lo."],
  ["jlpt-n2-u09-001", "jlpt-n2-u09-002", "Chia nhóm tùy theo năng lực. Cách làm thay đổi theo một tiêu chí.", "Tăng chuyến để đáp lại yêu cầu. Hành động là lời đáp với mong đợi của người khác."],
  ["jlpt-n1-u01-001", "jlpt-n1-u01-003", "Ngay khi chuông reo, mọi người đứng dậy. Hai vế có thể có chủ thể khác nhau.", "Anh ấy về đến nơi liền ngủ. Cùng một người làm hai hành động liên tiếp."],
  ["jlpt-n1-u02-001", "jlpt-n1-u02-002", "Lời thăm hỏi trang trọng. Chuyến đến thăm cũng là dịp để cảm ơn.", "Nhân lúc đi dạo thì mua hoa luôn. Hai việc được kết hợp trong một chuyến."],
  ["jlpt-n1-u05-009", "jlpt-n1-u05-010", "Tác phẩm xứng đáng để thưởng thức. Mẫu khẳng định đánh giá giá trị.", "Lời nói xấu khó nghe đến mức không chịu nổi. Đây là phản ứng của người nghe."],
  ["jlpt-n1-u06-011", "jlpt-n1-u06-012", "Câu chuyện chắc chắn sẽ khiến người ta xúc động. Nhấn mạnh tác động tất yếu.", "Nếu không xin lỗi thì sự việc khó giải quyết ổn thỏa. Nhấn mạnh việc buộc phải làm."],
  ["jlpt-n1-u09-008", "jlpt-n1-u09-009", "Văn bản là phương tiện thông báo. Lối nói thường dùng trong văn phong trang trọng.", "Điểm số là căn cứ đánh giá. Câu này bác bỏ việc chỉ dựa vào một tiêu chí."],
];

export function connectContrasts(byId: Map<string, GrammarEntry>) {
  for (const [a, b, first, second] of contrasts) {
    const left = byId.get(a);
    const right = byId.get(b);
    if (!left || !right) continue;
    for (const [row, other, note, difference] of [[left, right, first, second], [right, left, second, first]] as const) {
      row.contrasts ??= [];
      row.contrasts.push({
        id: other.id, structure: other.structure, formula: other.formula,
        sentence: other.sentence, example_vi: other.example_vi, note, difference,
      });
    }
  }
}

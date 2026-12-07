# Bầu cử blockchain với hai chế độ xác thực
**Câu hỏi của đồ án:** Sinh viên có thể bỏ phiếu bằng tài khoản trường, không cần ví, nhưng vẫn để người xem kiểm tra kết quả trên blockchain như thế nào?

| | Công khai | Ẩn danh |
|---|---|---|
| Quyền bỏ phiếu | Hợp đồng kiểm tra địa chỉ trong danh sách đã khóa | Hợp đồng kiểm tra chứng thư RSA cấp riêng cho cuộc bầu cử |
| Ai ký lựa chọn? | Dịch vụ danh tính giữ khóa đại diện | Trình duyệt giữ khóa dùng một lần |
| Chống bỏ lại | Đánh dấu địa chỉ đã dùng | Đánh dấu số sê-ri đã dùng |
| Điều quan sát được | Lựa chọn và số phiếu tức thời | Lựa chọn và số phiếu tức thời |
| Gas của một lần bỏ phiếu thử nghiệm | 83.119 | 2.050.244 |

**Đóng góp:** cùng một giao diện và quy trình quản trị hỗ trợ hai cách xác thực thật. Relayer trả gas. Hợp đồng khóa cấu hình, kiểm tra quyền, từ chối bỏ phiếu trùng và ghi sự kiện để kiểm đếm độc lập. Chữ ký mù tách bản ghi cấp quyền khỏi chứng thư xuất hiện trên chuỗi. Chữ ký của khóa dùng một lần ràng buộc chứng thư với lựa chọn.

**Bằng chứng:** 12 kiểm thử hợp đồng/API đạt; hai kịch bản Chromium đạt đến công bố kết quả. Kiểm thử riêng xác nhận hai yêu cầu cấp khác nhau đồng thời chỉ có một yêu cầu thành công. Khi trình bày, lấy mã giao dịch từ phiên demo hiện tại.

**Giới hạn:** lựa chọn vẫn công khai. IP và thời điểm có thể giúp đối chiếu danh tính. Bên cấp quyền có thể tự phát hành thêm chứng thư. Bộ xác minh Solidity chưa được kiểm toán. Chế độ phiếu kín vẫn khóa.

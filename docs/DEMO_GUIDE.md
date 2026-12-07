# Demo bốn phút
**Chuẩn bị trong Ubuntu** (hai terminal tại thư mục repo):
```bash
cd ~/blockchain-practice/adaptive-privacy-voting
npm ci
npm run build
npm run chain
```
Terminal thứ hai: chạy `npm start`. Chờ thông báo ready, mở http://localhost:3000. Khởi động API có thể mất vài giây để biên dịch và tạo khóa. Đã có hai cuộc bầu cử mẫu ở trạng thái nháp. Tài khoản admin và student01 đến student10 dùng mật khẩu CampusDemo1! trừ khi đã đặt DEMO_PASSWORD trước lần tạo dữ liệu đầu.
 
| Thời gian | Thao tác |
|---|---|
| 0:00–0:50 | Đăng nhập admin. Chọn Tạo cuộc bầu cử, chọn Ẩn danh, nhập tên và hai ứng viên trên hai dòng. Chọn cử tri gồm student01, lưu và mở bầu cử. Nếu cần rút ngắn, mở bản nháp Student feedback đã có ba ứng viên. |
| 0:50–1:45 | Đăng xuất, đăng nhập student01, mở cuộc bầu cử vừa tạo. Nhận chứng thư, chọn ứng viên, xác nhận bỏ phiếu. Giữ tab đến hết lượt bỏ phiếu. |
| 1:45–2:30 | Chỉ ra mã giao dịch, khối đã xác nhận và số phiếu. Bỏ lại lần hai trong cùng tab để thấy hợp đồng từ chối. |
| 2:30–3:20 | Đăng nhập lại admin. Đóng bầu cử, bắt đầu kiểm phiếu, công bố kết quả. |
| 3:20–4:00 | Đăng xuất. Mở nhật ký, đối chiếu các sự kiện với kết quả. So sánh chi phí gas và quyền giữ khóa của hai chế độ trong PRESENTATION_SUMMARY.md. |

**Chạy lại sạch:** dừng API và Hardhat bằng Ctrl+C trong hai terminal, đóng tab cũ, chạy `bash scripts/reset-demo.sh`. Script kiểm tra cổng, chuyển toàn bộ dữ liệu cục bộ vào thư mục sao lưu riêng, rồi cho phép khởi tạo lại. Chạy lại `npm run chain` và `npm start`. Blockchain Hardhat cũ là dữ liệu trong bộ nhớ; bản sao SQLite không khôi phục lịch sử chuỗi. Chỉ khởi động lại API thì giữ nguyên cả node lẫn SQLite.

**Kiểm thử** khi hai dịch vụ đang chạy:
```bash
npm test
npx playwright install --with-deps chromium
npm run test:browser
npm run test:browser -- --anonymous
node tests/issuance.mjs
```
Các lệnh kiểm thử tạo thêm cuộc bầu cử và thay đổi thời gian chuỗi cục bộ. Dùng phiên mới để thuyết trình.

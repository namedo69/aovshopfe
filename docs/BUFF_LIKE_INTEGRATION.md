# AutoBuff độ hot — tích hợp shop

Luồng tham chiếu: `D:\aovshopfeHuy` và `D:\aovshopbeHuy`. Backend ở `F:\avpshopbe\backend` đã deploy và migrate trên VPS ngày 04/12/2026, API `https://be.langxang.shop/api/v1` (upstream cổng 3000). Chưa xác minh engine/PC chạy thật, chưa deploy frontend production trong đợt này.

## Tạo gói

Vào `/admin/products` → Thêm Gói Mới → **AutoBuff độ hot (PC)**.

- Giá bán / giá gốc là **giá một gói**, không phải giá một like.
- Cấu hình số like mỗi gói và số gói tối đa mỗi đơn.
- Tổng like không quá 1.000.000; số gói không quá 10.000.
- Lưu sản phẩm với schema `{"productType":"buff_like","likesPerItem":100,"required":["targetName"]}`, `minQuantity: 1`, `maxQuantity` theo cấu hình.
- Không có giá hoặc gói giả được thêm tự động vào database.

Khách đặt tại `/buff-like`, nhập tên nhân vật và số gói. Không yêu cầu UID vì API dự án tham chiếu dùng `targetName`.

## Hợp đồng API frontend/backend

Các đường dẫn tương đối với `VITE_API_BASE_URL`, dùng auth của shop:

| API | Chức năng |
| --- | --- |
| `GET /products` | Trả sản phẩm với `inputSchema.productType = buff_like`, `likesPerItem`, `minQuantity`, `maxQuantity` |
| `POST /orders` | Tạo đơn và thanh toán bằng ví shop |
| `GET /buff-like/jobs` | Danh sách tiến độ của khách hiện tại |
| `GET /admin/buff-like/jobs` | Hàng đợi toàn bộ khách, chỉ admin |
| `DELETE /admin/buff-like/:orderId` | Xóa đơn được backend đánh dấu `can_delete`; không tự hoàn tiền |
| `POST /admin/buff-like/:orderId/recover` | Chạy bù có xác nhận tiến độ thực tế và engine cũ đã dừng |

Payload đặt đơn, header `Idempotency-Key`:

```json
{
  "items": [{
    "productId": "ID_SAN_PHAM",
    "quantity": 2,
    "customerInput": { "targetName": "TenNhanVat" }
  }],
  "customerNote": "Ghi chú nếu có"
}
```

Backend phải kiểm tra quyền, loại sản phẩm, giới hạn số lượng, tên nhân vật, giá/chiết khấu, số dư; trừ ví và tạo đơn trong transaction có idempotency. Số like được tính từ cấu hình sản phẩm trên server, không tin giá do frontend tính. Không chuyển đơn buff sang nhà cung cấp Chung Sức.

Job trả về: `order_id`, `order_code`, `target_name`, `requested`, `done`, `state`, `status`, `generation`; tùy chọn `engine_status`, `engine_message`, `recovery_reason`, `can_delete`. Frontend đọc mỗi 5 giây. Chi tiết đơn có thể trả thêm `buff_like_feedback` với `state`, `done`, `requested`, `engine_status`, `engine_message`.

Phản hồi thành công `/orders` phải trả mã đơn và số tiền thực tế. Khi timeout hoặc kết quả chưa rõ, frontend giữ nguyên idempotency key để thử lại, không tự tạo key mới cho cùng lần đặt. Không tự hoàn tiền hay tự chạy lại đơn không rõ kết quả.

## Giới hạn triển khai

- Backend shop là `F:\avpshopbe\backend`, module `src/modules/buff-like.ts`. Trước khi khởi động code mới phải chạy `npm run db:migrate:buff-like` trong backend trên PostgreSQL shop hiện có (sao lưu/thử staging trước). Xem `F:\avpshopbe\backend\docs\BUFF_LIKE.md`.
- Backend Python trong thư mục `AutoBuffDoHot_Khach.exe` dùng mô hình shop/ví riêng; không nối trực tiếp API này từ trình duyệt để tránh trừ ví hai lần hoặc bỏ qua quyền shop.
- Backend đã có checkout/trừ ví/queue/claim/report/sync/recovery; vẫn cần PC receiver nhận queue riêng để hoàn tất end-to-end. Agent Chung Sức không nhận đơn này. Receiver tham chiếu tại `D:\aovshopbeHuy\pc-agent\buff_like.py` chưa được copy/chạy trong dự án thực tế; cần xác minh API/port của đúng engine trước.
- Backend không tự chạy bù khi mất lịch sử engine hoặc không rõ đã gửi lệnh thành công. `autoResumeMissing:true` vẫn đưa đơn về `needs_review`; admin phải xác nhận engine cũ đã dừng và tiến độ thực tế trước khi recovery.
- Route `/buff-like` nằm trong shop thường. Nếu môi trường bật `VITE_NATIVE_TLT=1`, router hiện hữu chuyển toàn website sang chế độ TLT riêng và không cung cấp các route shop; không bật chế độ này khi dùng gói trong shop.
- Không sửa/xóa các thay đổi TLT có sẵn. Không chạy `.exe`, không sao chép tài khoản, khóa license hoặc secret vào frontend.

## Kiểm tra thủ công trên staging sau khi migrate và cấu hình PC

1. Tạo gói inactive rồi kiểm tra không xuất hiện ở form; bật lại và kiểm tra số like/giá mỗi gói.
2. Đặt bằng khách, kiểm tra số tiền thực trừ ví và chỉ một đơn khi thử lại cùng idempotency key.
3. Kiểm tra cấp bậc/giá riêng và admin miễn phí do backend xác nhận.
4. PC nhận đúng tên nhân vật và `quantity × likesPerItem`; tiến độ lên đúng đơn.
5. Kiểm tra lỗi engine/needs_review không tự gửi lại, xóa/chạy bù chỉ admin và cần xác nhận.

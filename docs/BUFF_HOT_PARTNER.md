# Buff Hot — nối API đối tác qua backend

Trang sử dụng: `/buff-like`, file `src/pages/orders/BuffLikePage.vue`.

- Nút quét hồ sơ/hạn mức miễn phí bằng tên ingame hoặc UID.
- Đặt gói qua checkout hiện hữu; backend tự quét lại trước khi trừ tiền.
- Ví đối tác/chiết khấu chỉ hiển thị admin; ví khách và giá bán vẫn theo shop.
- Tiến độ lấy từ backend mỗi 5 giây; backend tra cứu đối tác mỗi tối thiểu 15 giây/đơn.
- Khách chỉ hủy được đơn của mình; admin có thể yêu cầu hủy mọi đơn API.
- Hủy/chạy thiếu chưa tự hoàn tiền. Hiển thị chờ đối soát, không tự chạy bù.
- Đơn PC cũ giữ luồng cũ. Không sửa trang `/tlt` chưa commit.

Không cần và không được thêm partner key vào `VITE_*`, source FE hoặc localStorage.
Backend production phải có `/api/v1/buff-hot/*` và migration partner trước khi phát hành FE.

Kiểm tra:

```sh
npm run test:buff-like
npm run build
```

Tài liệu backend: `F:/avpshopbe/backend/docs/BUFF_HOT_PARTNER.md`.

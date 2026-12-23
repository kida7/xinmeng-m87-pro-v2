# Xinmeng M87 Pro V2 – trang cài đặt và cách nạp QMK

Dự án không chính thức cho bàn phím cơ ba chế độ Xinmeng (新盟) M87 Pro V2.

**Trang cài đặt:** https://kida7.github.io/xinmeng-m87-pro-v2/ (Chrome hoặc Edge trên máy tính, cắm dây USB)

Trang đọc mọi thứ từ chính bàn phím, ghi thẳng vào đó rồi đọc lại để đối chiếu. Không lưu gì trong trình duyệt.

- Gán phím cho 4 lớp, kèm Ctrl/Shift/Alt/Win, và việc riêng khi giữ phím
- 16 macro
- Hiệu ứng, màu, độ sáng, bật tắt từng vùng đèn
- Snap Tap (SOCD), Auto Shift, tự tắt đèn khi dùng không dây

Trang cần firmware QMK. Firmware gốc không có cách đọc bảng phím nào mà chúng tôi biết.

## Tình trạng

| Phần | Đã kiểm tra | Chưa kiểm tra |
| --- | --- | --- |
| Nạp QMK v2.2.0 lên M87 Pro V2 | Một bàn phím, checksum khớp, đọc được bảng phím | Các lô hàng khác |
| Trang cài đặt | Bàn phím giả lập, có mất gói; đọc toàn bộ cài đặt từ bàn phím thật | Ghi vào bàn phím thật |

## Nạp QMK, không cần tháo phím

**Rủi ro:** nạp sẽ xóa firmware gốc. Chưa có bản sao nào để quay về, và mọi cài đặt cũ sẽ mất. Bạn tự chịu trách nhiệm.

Firmware là của [qpneruy/AttackShark-M87-QMK](https://github.com/qpneruy/AttackShark-M87-QMK) (GPL-2.0), viết cho M87 thường. M87 Pro V2 đã thử dùng cùng chip: HFD2201KBA (SN32F248B) và CH582F.

1. Tải `attackshark_m87_default.bin` ở [trang phát hành](https://github.com/qpneruy/AttackShark-M87-QMK/releases) và [SonixFlasherC](https://github.com/SonixQMK/SonixFlasherC/releases).
2. Cắm bàn phím bằng dây USB. Kiểm tra mã USB là `0C45:8006`.
3. Cài [usbipd-win](https://github.com/dorssel/usbipd-win), mở cửa sổ lệnh bằng quyền quản trị rồi chạy `python tools/enter_bootloader.py`. Bàn phím ngừng gõ và hiện thành `0C45:7040`.
4. Xem thông tin chip: `sonixflasher -v 0c45/7040 -i`. **Chỉ đi tiếp nếu là SN32F24XB, 64 KB.**
5. Nạp: `sonixflasher -v 0c45/7040 -f attackshark_m87_default.bin`. Không rút dây cho tới khi báo xong.

Sau khi nạp, `Fn + Esc` đưa bàn phím vào lại chế độ nạp. Lỡ bấm thì rút dây cắm lại.

Vì sao cần usbipd: lệnh phải gửi tới giao diện USB số 0, mà Windows giữ giao diện đó cho bàn phím. Chi tiết ở [notes/findings.md](notes/findings.md).

## Lỗi đã biết

**Dùng không dây, bấm Win + X rồi nhả thì menu Start mở ra.** Firmware v2.2.0 gửi phím Win và phím X qua hai "bàn phím" khác nhau của dongle, nên nhiều khả năng Windows lặp lại phím Win sau phím X. Cách tránh: gán **Bật/tắt NKRO** (mục Phím, nhóm Bàn phím) cho một phím ở lớp Fn, bấm một lần. Cách này chưa được xác nhận trên bàn phím thật.

## Phát triển

`npm test` chạy kiểm thử (Node 20 trở lên). Trang nằm trong `docs/`, không cần bước dựng. Thêm ngôn ngữ: chép một khối trong `docs/i18n.js`.

## Ghi công

Firmware: qpneruy và QMK / SonixQMK. Công cụ nạp: SonixQMK.

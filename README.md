# Xinmeng M87 Pro V2 – trang cài đặt và cách nạp QMK

Dự án không chính thức cho bàn phím cơ ba chế độ Xinmeng (新盟) M87 Pro V2.

**Trang cài đặt:** https://kida7.github.io/xinmeng-m87-pro-v2/ (Chrome hoặc Edge trên máy tính, cắm dây USB)

Trang đọc mọi thứ từ chính bàn phím, ghi thẳng vào đó rồi đọc lại để đối chiếu. Không lưu gì trong trình duyệt.

- Gán phím cho 4 lớp, kèm Ctrl/Shift/Alt/Win, và việc riêng khi giữ phím
- 16 macro
- Hiệu ứng, màu, độ sáng, bật tắt từng vùng đèn
- Snap Tap (SOCD), Auto Shift, tự tắt đèn khi dùng không dây

Kéo thả: chức năng lên phím, phím sang phím để đổi chỗ, Ctrl/Shift/Alt/Win lên phím để bấm kèm.

Trang cần firmware QMK. Firmware gốc không có cách đọc bảng phím nào mà chúng tôi biết.

| Kết nối | Firmware ở đây | QMK v2.2.0 của qpneruy |
| --- | --- | --- |
| Dây USB | Có | Có |
| Dongle 2.4G | Có | Không |
| Bluetooth | Không | Không |

## Tình trạng

Mọi thứ mới thử trên **một** bàn phím.

| Phần | Đã kiểm tra | Chưa kiểm tra |
| --- | --- | --- |
| Firmware v1.0.0 | Nạp, checksum khớp, gõ phím | Ngủ và thức khi chạy pin lâu, các lô hàng khác |
| Cài đặt qua dây và dongle | Đọc, ghi, đọc lại, khôi phục trên bàn phím thật | |
| Win + X khi không dây | Kiểm thử mã | Đo trực tiếp trên Windows |
| Vào chế độ nạp từ firmware gốc | Đã làm được trên bàn phím thật bằng bản đầu của script | Bản script rút gọn trong repo |

## Cài từ bàn phím nguyên bản, không cần tháo phím

**Rủi ro:** nạp sẽ xóa firmware gốc. Chưa có bản sao nào để quay về, và mọi cài đặt cũ sẽ mất. Bạn tự chịu trách nhiệm.

Cần Windows, [Python 3](https://www.python.org/downloads/), [usbipd-win](https://github.com/dorssel/usbipd-win/releases) và [SonixFlasherC](https://github.com/SonixQMK/SonixFlasherC/releases).

1. Ở [trang phát hành](https://github.com/kida7/xinmeng-m87-pro-v2/releases/latest), tải `m87-pro-v2-v1.0.0.bin` và `enter_bootloader.py`, để chung thư mục với `sonixflasher.exe`.
2. Cắm bàn phím bằng dây USB, gạt công tắc về chế độ có dây. Kiểm tra mã USB là `0C45:8006`.
3. Mở cửa sổ lệnh **bằng quyền quản trị** trong thư mục đó, chạy `python enter_bootloader.py`. Bàn phím ngừng gõ và hiện thành `0C45:7040`.
4. Chạy `sonixflasher -v 0c45/7040 -i`. **Chỉ đi tiếp nếu là SN32F24XB, 64 KB.**
5. Chạy `sonixflasher -v 0c45/7040 -f m87-pro-v2-v1.0.0.bin`. Không rút dây cho tới khi báo xong.
6. Mở [trang cài đặt](https://kida7.github.io/xinmeng-m87-pro-v2/) và bấm Kết nối.

Đang chạy QMK rồi: thay bước 3 bằng bấm `Fn + Esc`. Lỡ vào chế độ nạp thì rút dây cắm lại.

Vì sao cần usbipd: lệnh phải gửi tới giao diện USB số 0, mà Windows giữ giao diện đó cho bàn phím. Chi tiết ở [notes/findings.md](notes/findings.md).

## Firmware

Dựa trên [qpneruy/AttackShark-M87-QMK](https://github.com/qpneruy/AttackShark-M87-QMK) v2.2.0 (GPL-2.0), vốn viết cho M87 thường. Thay đổi và cách build: [firmware-src](firmware-src/README.md). Mã nguồn đầy đủ nằm trong mỗi bản phát hành. M87 Pro V2 đã thử dùng chip HFD2201KBA (SN32F248B) và CH582F.

## Phát triển

`npm test` chạy kiểm thử (Node 20 trở lên). Trang nằm trong `docs/`, không cần bước dựng. Thêm ngôn ngữ: chép một khối trong `docs/i18n.js`.

## Ghi công

Firmware: qpneruy và QMK / SonixQMK. Công cụ nạp: SonixQMK.

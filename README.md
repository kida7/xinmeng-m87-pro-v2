# Xinmeng M87 Pro V2 – trang cài đặt và cách nạp QMK

Dự án không chính thức cho bàn phím cơ ba chế độ Xinmeng (新盟) M87 Pro V2.

**Trang cài đặt:** https://kida7.github.io/xinmeng-m87-pro-v2/ (Chrome hoặc Edge trên máy tính)

Trang đọc mọi thứ từ chính bàn phím, ghi thẳng vào đó rồi đọc lại để đối chiếu. Không lưu gì trong trình duyệt.

- Gán phím cho 4 lớp, kèm Ctrl/Shift/Alt/Win, và việc riêng khi giữ phím
- 16 macro
- Hiệu ứng, màu, độ sáng, bật tắt từng vùng đèn
- Snap Tap (SOCD), Auto Shift, tự tắt đèn khi dùng không dây

Kéo thả: chức năng lên phím, phím sang phím để đổi chỗ, Ctrl/Shift/Alt/Win lên phím để bấm kèm.

Trang cần firmware QMK. Firmware gốc không có cách đọc bảng phím nào mà chúng tôi biết.

| Kết nối | Cài đặt | Cập nhật firmware |
| --- | --- | --- |
| Dây USB | Có | Có |
| Dongle 2.4G | Có | Có, từ v1.3.0 |
| Bluetooth | Có, từ v1.2.0, trên Windows (xem bên dưới) | Không |

Với QMK v2.2.0 của qpneruy, trang chỉ cài đặt được qua dây.

## So với firmware gốc

Phần cứng giữ nguyên, chỉ thay firmware. **Chưa rõ** nghĩa là chúng tôi chưa kiểm tra được trên firmware gốc, không có nghĩa là không có.

| Tính năng | Firmware gốc | Firmware ở đây (v1.3.0) |
| --- | --- | --- |
| Dây USB, dongle 2.4G, Bluetooth | Có [1]; Bluetooth 3 máy [2] | Có, Bluetooth 3 máy |
| Chỉnh cài đặt bằng | Phần mềm của hãng, phải cài [2] | Trang web, chạy trong Chrome hoặc Edge |
| Đọc lại cài đặt từ bàn phím | Chưa tìm thấy lệnh đọc bảng phím | Có: phím, macro, đèn, tính năng |
| Chỉnh cài đặt không cần dây | Qua dongle, không qua Bluetooth [2] | Qua dongle; qua Bluetooth trên Windows (cài thêm một file nhỏ) |
| VIA | Không trả lời lệnh VIA (đã thử qua dongle) | Có |
| Gán phím | Có [2] | 4 lớp, phím bấm kèm, việc riêng khi giữ phím |
| Macro | Có [2], số lượng chưa rõ | 16 macro, dùng chung 167 byte |
| Đèn | RGB [1], số hiệu ứng chưa rõ | 25 hiệu ứng; bật tắt riêng đèn phím, hai dải bên, thanh logo |
| Snap Tap (SOCD) | Chưa rõ | Có, chọn cặp phím và cách xử lý |
| Auto Shift | Chưa rõ | Có |
| Tự tắt đèn khi dùng không dây | Chưa rõ | Có, chỉnh được 1 đến 10 phút |
| Xem mức pin | Chưa rõ | `Fn + Alt`, hiện trên hàng số |
| Cập nhật firmware | Chưa rõ | Từ trang web, qua dây hoặc dongle |
| Mã nguồn | Không thấy công bố | GPL, gửi khi có yêu cầu |

**Mất gì khi đổi:** firmware gốc bị xóa và chưa có bản sao để quay về; phần mềm của hãng không còn dùng được với bàn phím; thời gian dùng pin chưa đo nên chưa biết hơn hay kém.

[1] Theo [trang bán M87 Pro V2](https://assets-cdn.vtenh.com/en/products/m87-pro-v2-attack-shark-keyboard).

[2] Theo hướng dẫn do bên thứ ba đăng cho **M87 Pro**, không phải V2 ([1](https://manuals.plus/ae/1005006862336046), [2](https://manuals.plus/ae/1005007072205404)). Bản V2 có thể khác; chúng tôi chưa tự kiểm tra. Biết rõ hơn thì mở một issue.

## Cài đặt qua Bluetooth (Windows)

Làm một lần:

1. Bàn phím cần firmware v1.2.0 trở lên (nạp một lần bằng cáp) và đang nối Bluetooth với máy.
2. Trên trang cài đặt bấm **Lần đầu dùng Bluetooth**, tải `m87-bluetooth.cmd` và mở nó. Không cần quyền quản trị.
3. Quay lại trang, trang tự kết nối. Nếu Chrome hỏi quyền truy cập ứng dụng trên thiết bị này hoặc mạng nội bộ, chọn Cho phép.

Từ lần sau chỉ bấm **Kết nối**: trang tự thử dây, dongle, rồi Bluetooth, và tự mở chương trình. Khi Chrome hỏi mở M87 Pro V2 Bluetooth, tích Luôn cho phép để không bị hỏi lại.

Bàn phím chạy pin tự ngủ sau vài phút không gõ: bấm một phím rồi thử lại. Lúc truyền, đèn Caps, Num, Scroll có thể nháy. Chậm hơn dây và dongle nhiều.

Vì sao cần file riêng: qua Bluetooth bàn phím chỉ nhận được trạng thái đèn khóa, mà trang web không được điều khiển đèn đó. File tự chép vào `%LOCALAPPDATA%\M87Bluetooth` và đăng ký địa chỉ `m87-bluetooth:` để trang gọi. Lúc chạy có một cửa sổ thu nhỏ; nó chỉ nghe trong máy (`127.0.0.1`), chỉ nhận lệnh từ trang này và tự đóng sau 15 phút không dùng. Gỡ trong Settings, Apps.

## Tình trạng

Mọi thứ mới thử trên **một** bàn phím.

| Phần | Đã kiểm tra | Chưa kiểm tra |
| --- | --- | --- |
| Firmware v1.3.0 | Nạp, checksum khớp, gõ phím | Ngủ và thức khi chạy pin lâu, các lô hàng khác |
| Cài đặt qua dây và dongle | Đọc, ghi, đọc lại, khôi phục trên bàn phím thật | |
| Cài đặt qua Bluetooth | Đọc, ghi, đọc lại, khôi phục trên bàn phím thật; trang chạy trong Chromium qua cầu nối tới máy Windows; cài, mở từ địa chỉ, tự đóng và gỡ trên Windows; tự nhận dây, dongle, Bluetooth với bàn phím giả lập | Hộp thoại mở chương trình trong Chrome trên máy Windows đó |
| Cập nhật qua dongle | Mã của trang ghi trọn firmware trên bàn phím thật qua cầu nối, ngắt ở giữa rồi nạp tiếp; cố ý treo và khởi động lại khi mới ghi một phần, cả hai lần bàn phím tự về chế độ nạp cáp | Bấm trực tiếp trong Chrome |
| Win + X khi không dây | Kiểm thử mã | Đo trực tiếp trên Windows |
| Nạp và cập nhật từ trang web | Mã nạp của trang chạy trên bàn phím thật qua cầu nối, đối chiếu khớp hai lần; giao diện với bàn phím giả lập | Bấm trực tiếp trong Chrome |
| Vào chế độ nạp từ firmware gốc | Đã làm được trên bàn phím thật bằng bản đầu của script | `m87-bootloader.cmd` và bản script rút gọn |

## Cài từ bàn phím nguyên bản, không cần tháo phím

**Rủi ro:** nạp sẽ xóa firmware gốc. Chưa có bản sao nào để quay về, và mọi cài đặt cũ sẽ mất. Bạn tự chịu trách nhiệm.

Cắm dây USB, gạt công tắc về chế độ có dây, mở **[trang nạp firmware](https://kida7.github.io/xinmeng-m87-pro-v2/flash.html)** bằng Chrome hoặc Edge và bấm nút. Trang tự nhận loại phím, tự lấy firmware, kiểm tra chip trước khi ghi và đối chiếu sau khi ghi.

- **Đã có v1.1.0 trở lên:** không cần làm gì thêm.
- **QMK cũ hơn:** bấm `Fn + Esc` khi trang yêu cầu.
- **Phím zin:** chạy `m87-bootloader.cmd` do trang đưa (Windows, một lần duy nhất). File cần [usbipd-win](https://github.com/dorssel/usbipd-win) và sẽ hỏi trước khi cài.

Lỡ vào chế độ nạp mà chưa ghi gì thì rút dây cắm lại. Trang giữ lại cài đặt và ghi trả sau khi nạp, trừ lần đầu trên phím zin.

### Cập nhật qua dongle 2.4G

Bàn phím đã có v1.3.0 trở lên thì cập nhật được không cần cáp: gạt công tắc về 2.4G, mở trang nạp, bấm nút và chọn 2.4G Dongle. Trong lúc nạp bàn phím không gõ được.

Lỡ mất sóng hay đóng trang: mở lại trang và nạp tiếp chỗ dở. Lỡ hết pin hoặc không nạp tiếp được: rút cáp, gạt công tắc về chế độ có dây, đợi 30 giây, cắm cáp lại rồi nạp bằng cáp. Bàn phím chỉ đánh dấu firmware mới là dùng được sau khi đối chiếu toàn bộ; chưa có dấu đó thì chip tự vào chế độ nạp qua cáp. Không cập nhật được qua Bluetooth.

Vì sao phím zin cần file riêng: lệnh phải gửi tới giao diện USB số 0, mà trình duyệt và Windows đều giữ giao diện đó cho bàn phím. Chi tiết ở [notes/findings.md](notes/findings.md).

<details><summary>Cách khác: nạp bằng dòng lệnh</summary>

Cần Python 3, usbipd-win và [SonixFlasherC](https://github.com/SonixQMK/SonixFlasherC/releases). Tải `m87-pro-v2-v1.3.0.bin` và `enter_bootloader.py` ở [trang phát hành](https://github.com/kida7/xinmeng-m87-pro-v2/releases/latest).

1. Trong cửa sổ lệnh quyền quản trị: `python enter_bootloader.py`. Bàn phím hiện thành `0C45:7040`.
2. `sonixflasher -v 0c45/7040 -i`. **Chỉ đi tiếp nếu là SN32F24XB, 64 KB.**
3. `sonixflasher -v 0c45/7040 -f m87-pro-v2-v1.3.0.bin`. Không rút dây cho tới khi báo xong.
</details>

## Firmware

Dựa trên [qpneruy/AttackShark-M87-QMK](https://github.com/qpneruy/AttackShark-M87-QMK) v2.2.0 và QMK (GPL-2.0-or-later). Repo này chỉ chứa firmware đã biên dịch (`docs/firmware/*.hex`). Cần mã nguồn theo GPL: mở một issue. M87 Pro V2 đã thử dùng chip HFD2201KBA (SN32F248B) và CH582F.

## Phát triển

`npm test` chạy kiểm thử (Node 20 trở lên). Trang nằm trong `docs/`, không cần bước dựng. Thêm ngôn ngữ: chép một khối trong `docs/i18n.js`.

## Ghi công

Firmware: qpneruy và QMK / SonixQMK. Công cụ nạp: SonixQMK. Phông chữ: Be Vietnam Pro và Saira (giấy phép OFL, xem `docs/font/`). Ảnh bàn phím lấy từ [trang bán hàng của Kabyz Tech](https://kabyztech.com/product/xinmeng-m87-pro-v2-mechanical-keyboard-gradient-black/), bản quyền thuộc về chủ ảnh.

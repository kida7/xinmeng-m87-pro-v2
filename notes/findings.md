# Xinmeng M87 Pro V2: ghi chép (2026-12-23)

- USB: `0C45:8006` "SONIX / M87 keyboard", kênh cấu hình `FF13:0001` (MI_02), report 64 byte (feature, input, output).
- Dongle 2.4G: `05AC:024F` "2.4G Dongle", `FF60:0061`, MI_03 (32 byte) và MI_04 (64 byte).
- Firmware gốc không trả lời lệnh VIA (`01`, qua dongle) và `AA 10` (qua USB).
- `04 F5` qua USB: trả lời `04 F5 00 01`. Trong driver XVX M87 Pro V1.1 (khai báo 05AC:024F "USB KEYBOARD", có lẽ đời cũ), lệnh này đọc màu đèn đang sáng. Chưa thấy lệnh đọc bảng phím.
- KHÔNG gửi `04 19`: dự án ak820-rs ghi là lệnh xóa macro.
- Chip: HFD2201KBA (bộ nạp báo SN32F24XB, 64 KB, CS1) và WCH CH582F.
- Vào chế độ nạp từ firmware gốc, KHÔNG cần tháo phím: SET_REPORT feature (`21 09 0300 0000`, 64 byte) tới giao diện 0 với `AA 42 89 5A FF 71 62 CC` (kiểu `hfd`). Phím hiện lại là `0C45:7040`. Windows khóa giao diện 0 nên gửi qua usbipd-win (`tools/enter_bootloader.py`). Gửi vào MI_02 thì không có tác dụng.
- Đã nạp QMK v2.2.0 của qpneruy bằng sonixflasher 3.1.0, checksum 0x8b33 khớp. Checksum firmware gốc: 0x5f98 (không sao lưu được).
- Sau khi nạp: VIA protocol 0x000D, 4 lớp, 16 macro (vùng nhớ 167 byte), đọc được bảng phím.
- Người dùng đã gõ thử và báo chạy được, sau đó gặp lỗi Win + X (xem dưới).
- Cài đặt qua dongle: ghi `FF60:0061` (MI_03, 32 byte) thì CH582F gửi SN32 `81 <32> <tổng>`; SN32 gửi `91 <32> <tổng>` thì ra lại MI_03. MI_04 do dongle tự trả lời. `AB` với 3 byte ra MI_02 COL05. Trễ khoảng 12 ms, rớt khoảng 3%.

Tham khảo: qpneruy/AttackShark-M87-QMK (GPL-2.0+), SonixQMK/SonixFlasherC, igordev96/AJAZZ-AK820-Pro-Driver (MIT), deddroid/ak820-rs (MIT), s0ng1v/Octans.

## Win + X mở menu Start khi dùng không dây

- Dongle `05AC:024F` có hai bàn phím: MI_00 và MI_02 COL03. Bluetooth cũng có hai (COL01, COL05). Khi cắm dây, QMK gửi phím bổ trợ và phím thường chung một gói NKRO.
- `ch582f_driver_send_nkro` gửi phím bổ trợ bằng `A1`, phím thường bằng `A2`.
- Giả thuyết, chưa đo: hai gói tới hai bàn phím khác nhau, Windows lặp phím theo từng bàn phím, nên Win được lặp lại sau X và khi nhả thì mở Start.
- Đã sửa trong firmware v1.0.0 (dồn vào `A1`). Với v2.2.0: tắt NKRO (keycode `0x7013`, lưu trong EEPROM) thì mọi thứ đi chung trong `A1`.

## Bluetooth: không cài đặt, không nạp được

- Đo ngày 2026-12-23 khi nối Bluetooth: 7 nhóm HID (phím, chuột, âm lượng, hệ thống), không nhóm nào thuộc nhà sản xuất. Đường xuống duy nhất là 1 byte đèn khóa của bàn phím, mà WebHID chặn bàn phím.
- Dịch vụ GATT `FEE0/FEE1` (đọc, ghi) có vẻ là cổng OTA của WCH cho riêng CH582F. Chưa thử ghi, vì có thể làm hỏng chip sóng.
- Muốn có cài đặt qua Bluetooth thì phải sửa firmware CH582F, thứ chúng tôi không có mã nguồn.
- Nạp SN32: bộ nạp trong ROM chỉ dùng USB.

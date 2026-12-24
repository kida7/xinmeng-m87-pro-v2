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

## Bluetooth: cài đặt được, không nạp được

Đo ngày 2026-12-23 trên một bàn phím, Windows.

- Khi nối Bluetooth có 7 nhóm HID (phím, chuột, âm lượng, hệ thống), không nhóm nào thuộc nhà sản xuất. Đường xuống duy nhất là 1 byte đèn khóa của bàn phím, mà WebHID chặn bàn phím.
- Dịch vụ GATT `FEE0/FEE1` của CH582F nhận lệnh ghi nhưng đọc ra rỗng, không trả lời lệnh hỏi thông tin OTA của WCH, và không byte nào tới SN32. Chưa từng gửi lệnh xóa hay ghi flash.
- **Xuống:** `IOCTL_KEYBOARD_SET_INDICATORS` lên giao diện bàn phím, 3 đèn là 3 bit mỗi lần, khoảng 7,5 ms một lần, 300/300 tới nơi. Trạng thái Caps, Num, Scroll thật của Windows không đổi. Mỗi ký hiệu là hiệu với giá trị trước (mod 8): 5 rồi 6 mở khung, 1 đến 4 mang 2 bit. Khung: `<thẻ 2 bit, dài 6 bit><dữ liệu><CRC16>`.
- **Lên:** mã consumer không ai dùng: `7F00|thẻ` mở đầu, rồi `8000|đảo<<14|14 bit` chứa `<dài><dữ liệu><CRC16>`, cuối cùng `0000`. Chờ CH582F xác nhận giữa hai gói.
- `B0 <lệnh> <cao> <thấp> <số byte>` đọc cả khối thay vì từng gói 28 byte.
- Nạp SN32: bộ nạp trong ROM chỉ dùng USB.

## Cập nhật firmware qua dongle

Đo ngày 2026-12-24 trên một bàn phím.

- Khi vừa có điện, ROM khởi động (`0x1FFF0000`, đọc được từ ứng dụng) chạy trước. Nó chỉ chạy ứng dụng khi chân BOOT ở mức cao và từ tại `0xFFFC` là `0xAAAA5555`; nếu không thì ở lại bộ nạp USB `0C45:7040`.
- Để chạy ứng dụng, ROM đặt `SYS0.IVTM` (`0x40060024`) thành 1 rồi khởi động lại bằng phần mềm. Giá trị này còn nguyên sau khi khởi động lại, nên từ đó chip vào thẳng ứng dụng và bỏ qua ROM, kể cả khi ứng dụng mới ghi được một phần. Muốn quay về ROM thì ghi `0xA5A50000` vào `IVTM` trước, hoặc ngắt điện hẳn. Bàn phím có pin nên rút cáp là chưa đủ: rút cáp, gạt công tắc về nấc có dây, đợi rồi cắm lại.
- Khi `IVTM` là 0, ROM che flash ở địa chỉ thấp, nên chương trình cập nhật chỉ đổi sang 1 trong lúc đọc.
- Vì vậy firmware v1.3.0 chép một chương trình 1,5 KB vào RAM để tự ghi lại flash: xóa dấu ở `0xFFFC` trước, ghi từng nhóm 1 KB có CRC32, đối chiếu CRC32 toàn bộ rồi mới đặt lại dấu. Vùng cài đặt (`0xF7C0` đến `0xFFBF`) không bị ghi.
- Lệnh đi trong gói raw HID 32 byte qua dongle: `0B 4D 38 37 03` để bắt đầu, sau đó `F0` hỏi trạng thái, `F1` gửi dữ liệu, `F2` ghi, `F3` CRC, `F4` đặt dấu, `F5` khởi động lại.
- Watchdog với `TC = 0x3F`, chia 32: khởi động lại sau khoảng 8 giây.

## Chương trình Bluetooth trên Windows

- Trang mở nó qua địa chỉ `m87-bluetooth:start` (`HKCU\Software\Classes`). Lệnh đăng ký không nhận gì từ địa chỉ, nên trang web chỉ mở được nó chứ không truyền được tham số. `GET /hello` cho biết nó đang chạy.
- Trình duyệt không cho biết chương trình đã cài hay chưa, nên trang ghi nhớ đã từng thấy nó (`localStorage`, không chứa cài đặt).
- Bản biên dịch thành `.exe` ngay trên máy bị Symantec chặn (`Heur.AdvML.D`), kể cả một file rỗng, vì file không có chữ ký. Bản `.cmd` không bị chặn trên máy đã thử (2026-12-24).

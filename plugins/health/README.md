# Health

Canh trang web và dịch vụ của đội. Tool là một script POSIX sh dùng `curl`: chạy được ngay, không cần build.

## Địa chỉ

Mỗi đội một danh sách, điền ở trang của plugin trong app (**Địa chỉ cần canh**, setting `SITES`). Địa chỉ chỉ đến
từ đó, không bao giờ từ model hay nội dung event.

```
tiembanh.vn api=https://api.tiembanh.vn/healthz
```

- Cách nhau bằng dấu cách, dấu phẩy hoặc xuống dòng, tối đa 16.
- Không ghi `http://` thì hiểu là `https://`.
- Tên trong báo cáo lấy theo địa chỉ; muốn tên khác thì ghi `tên=` ở trước.
- Địa chỉ sai (không phải web, có user/password hay `#`) thì tool báo lỗi trước khi gọi bất cứ chỗ nào.

Mỗi địa chỉ chờ 3 giây, không theo redirect, không đọc hay in nội dung trang. Không gọi được hoặc trả 5xx thì cả
lượt chờ 15 giây rồi thử lại một lần, nên một lần rớt mạng hay một dịch vụ đang khởi động lại không thành sự cố.

## Hai tool

| Tool | Trả về |
| --- | --- |
| `health_probe` | mỗi địa chỉ một dòng: `<tên> status=<mã> latency_ms=<n>` hoặc `<tên> unreachable (…)` |
| `health_check` | một object JSON, cho việc lặp lại |

```json
{"healthy":false,"targets":[{"name":"api","status":503,"latency_ms":41,"healthy":false}],
 "down":true,"notify":true,"wake":true,"summary":"down: api status=503"}
```

- 2xx và 3xx là `healthy`. `down`, `notify` và `wake` chỉ `true` khi có địa chỉ không gọi được hoặc trả 5xx.
- 4xx không `healthy` nhưng không báo: dịch vụ vẫn trả lời, chỉ sai đường dẫn hoặc thiếu quyền. `summary` vẫn ghi.
- Chậm không bao giờ làm `notify`.

## Canh định kỳ

Mẫu việc `health-watch` thử 10 phút một lần và chỉ gọi model khi kết quả đổi: có chỗ vừa hỏng, hoặc vừa chạy lại.
Lượt yên ổn chỉ chạy tool, không tốn token. Plugin không tự bật lịch nào.

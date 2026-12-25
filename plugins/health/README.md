# Health

Kiểm tra một hoặc nhiều dịch vụ đã sẵn sàng chưa qua địa chỉ HTTP(S) do
operator cấu hình. Tool `probe` là một script POSIX sh dùng `curl`, nên plugin
chạy được ngay sau `soot plugin add health`, không cần build hay cài thêm
toolchain.

## Cấu hình địa chỉ

Địa chỉ chỉ đến từ cấu hình của operator, không bao giờ từ model hay nội dung
event.

- **Một địa chỉ:** URL trong `run.args` của `soot-plugin.json` (mặc định là health
  endpoint của runtime, `http://127.0.0.1:7788/healthz`).
- **Nhiều địa chỉ:** đặt biến môi trường `HEALTH_TARGETS` cho service của
  runtime và cấp nó cho plugin (`soot grant health`, hoặc
  `"grants": {"plugins": {"health": {"env": ["HEALTH_TARGETS"]}}}`). Giá trị là các cặp
  `name=url`, cách nhau bằng dấu cách hoặc dấu phẩy, tối đa 16 cặp:

  ```sh
  HEALTH_TARGETS="web=https://example.com/ api=https://api.example.com/healthz"
  ```

  Khi `HEALTH_TARGETS` có giá trị, nó thay cho URL trong `run.args`.

Mỗi địa chỉ được kiểm tra với timeout 3 giây, không follow redirect, không đọc
hay in body. Kết quả mỗi dòng là `<name> status=<code> latency_ms=<n>` hoặc
`<name> unreachable (network, TLS or timeout)`. 2xx, 3xx, 5xx và unreachable
đều là quan sát; chỉ cấu hình sai (URL không phải http/https, có user/password
hay fragment, tên không hợp lệ, quá 16 cặp, thiếu `curl`) mới làm tool lỗi.
Cả danh sách được kiểm tra trước khi gọi địa chỉ nào.

Địa chỉ không gọi tới được hoặc trả 5xx được thử lại một lần sau 4 giây (cả lượt
chỉ chờ một lần) rồi mới tính là hỏng, nên một lần rớt mạng hay một dịch vụ đang
khởi động lại không thành sự cố.

## Lịch chỉ đánh thức khi có sự cố (`health_check`)

Tool thứ hai, `check`, chạy cùng script với `--json` và trả một object JSON thay
cho các dòng chữ (tool `probe` giữ nguyên đầu ra cũ):

```json
{"ok":false,"targets":[{"name":"api","status":503,"latency_ms":41,"healthy":false}],
 "down":true,"notify":true,"wake":true,"summary":"down: api status=503"}
```

- `status` là mã HTTP, `null` khi không gọi tới được (khi đó `latency_ms` cũng là `null`).
- 2xx và 3xx là `healthy`. `notify`/`wake` (và `down`) chỉ `true` khi có địa chỉ
  không gọi tới được hoặc trả 5xx.
- 4xx: không `healthy` và `ok` là `false`, nhưng không `notify`. Dịch vụ đã trả
  lời nên vẫn đang chạy; 4xx từ một health URL là sai đường dẫn hoặc thiếu quyền
  trong cấu hình, người sửa cấu hình chứ đánh thức model mỗi lần kiểm cũng không
  sửa được. `summary` vẫn ghi nó (`up, not healthy: …`).
- Độ trễ không bao giờ làm `notify`.

Mẫu việc `health-watch` (thư mục `commands/`) là lịch này: 10 phút một lần, chỉ
đánh thức khi kết quả đổi (có địa chỉ hỏng, hoặc đã chạy lại), nên một sự cố dài
chỉ báo một lần. Chọn mẫu trong app, hoặc để Lead đề xuất.

Tự khai lịch thì nên chạy tool trước, chỉ gọi model khi có sự cố: một việc
lặp lại với `tool` `{"plugin":"health","name":"check","input":{}}` và
`wake_when` `{"notify": true}`. Lần kiểm yên ổn chỉ chạy tool, không tốn token;
mẫu nhóm `operations` dùng đúng cách này (`ops-health`).

## Chọn plugin

Trong Soot definition dùng `"plugins": ["health"]`; model gọi tool `health_probe` (hoặc `health_check` khi cần JSON) với `{}`. Chạy
`soot check --show` để xem plugin đã được cấp `HEALTH_TARGETS` chưa. Validation
không gọi địa chỉ nào.

Plugin không tự chạy lịch nào. Muốn kiểm tra định kỳ, tạo việc lặp từ mẫu
`health-watch`; muốn cảnh báo có debounce/SLA, dùng
monitoring bên ngoài rồi gửi event. Plugin [server-care](../server-care/README.md)
thêm skill phân loại cảnh báo và yêu cầu sửa lỗi có duyệt.

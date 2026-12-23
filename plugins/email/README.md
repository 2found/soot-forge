# email — gửi email qua SMTP

Plugin `email` gói gửi email chủ động. Gửi mail là external effect nên Soot phải chọn
`"plugins": ["email"]` tường minh; `"email:read"` chỉ cấp skill, không cấp tool gửi.

| Skill | Tool | Effect |
| --- | --- | --- |
| `email_smtp` | `email_send` (write) | gửi 1 email qua tài khoản bound |

Nhận mail (IMAP/inbox + ingress) theo blueprint BP-04/BP-06b — chưa có
trong plugin này.

## Credential (operator, không phải model)

`EMAIL_BINDING` (`soot-plugin.json` `needs`) là credential của operator — một JSON string, nhập cho
từng Soot trong Nest hoặc bind trong deployment `credentials` (qua `env` hoặc
`file`, kèm `operations`) — chứa toàn bộ cấu hình tài khoản:

```json
{
  "server": "smtp.example.com",
  "port": 587,
  "tls": "starttls",
  "username": "agent@example.com",
  "password": "app-password",
  "ca_file": "/etc/ssl/internal-ca.pem",
  "from": "agent@example.com",
  "from_name": "Soot Assistant",
  "journal": "/var/lib/soot/email-journal"
}
```

| Field | Bắt buộc | Ghi chú |
| --- | --- | --- |
| `server`,`port` | ✓ | Server do operator kiểm soát |
| `tls` | ✓ | `starttls` \| `implicit` \| `none` — `none` chỉ cho loopback test |
| `username`,`password` | cùng nhau | AUTH PLAIN |
| `ca_file` | | CA bundle riêng; thiếu → system roots. Không có `InsecureSkipVerify` |
| `from` | ✓ | Địa chỉ gửi; model không chọn sender |
| `from_name` | | Display name |
| `journal` | ✓ | Thư mục tuyệt đối cho durable intent/receipt |

Bind từ deployment:

```json
{
  "credentials": {
    "helper": {
      "EMAIL_BINDING": {"env": "EMAIL_BINDING", "operations": ["email_send"]},
      "ARTIFACT_STORE": {"env": "ARTIFACT_STORE", "operations": ["email_send"]}
    }
  }
}
```

`ARTIFACT_STORE` (tùy chọn) chỉ cần khi gửi attachments (ref `art_…` cùng layout với
plugin `artifacts`).

## Tool `email_send`

Input: `to[]` (1–20), `subject`, `text` và/hoặc `html`, `attachments[]`
(refs, ≤8), `action_id?` (idempotency key; thiếu → payload hash).

Output (stdout, exit 0): `{"kind":"receipt","receipt":{actionId,state,…}}`
với `state` = `succeeded` \| `failed` \| `unknown`. **`unknown` có thể đã
tới server** — durable journal (`<journal>/send-<actionId>.json`) ghi
`await_ack` và không resend; reconcile với mail server trước khi thử lại.
Message-ID được tạo và ghi journal trước khi DATA kết thúc nên server-side
lookup luôn có chìa khóa.

Một `action_id` đã gửi hoặc chưa biết kết quả gắn với đúng nội dung và tài khoản
gửi; đổi payload không được nhận receipt thành công của email cũ. Journal hỏng
hoặc receipt cũ thiếu `intentHash` phải đối chiếu trước, không tự gửi lại.
Claim `.send-<actionId>.lock/` ngăn hai process gửi cùng lúc. Process chết để lại
claim: operator chỉ gỡ sau khi chứng minh process đã dừng và đối chiếu journal
cùng Message-ID trên server; không tự xoá claim theo tuổi hoặc PID.

MIME: `text/plain`, `text/html`, `multipart/alternative` (khi cả hai) và
`multipart/mixed` + base64 attachments (≤8, mỗi file ≤8 MiB, tổng ≤16 MiB;
base64 xuống dòng theo giới hạn MIME 76 ký tự). Mailbox dùng địa chỉ ASCII;
SMTPUTF8 không được thương lượng. Header injection bị chặn ở
validate (CR/LF trong address/subject/name → lỗi, không gửi). TLS bắt
buộc verify cert (`starttls`/`implicit`); `tls:none` chỉ chạy khi server
là loopback — dành cho test server nội bộ.

## Runtime

```sh
(cd plugins/email/runner && go build -o ../bin/soot-email .)
```

## Kiểm tra

```sh
(cd plugins/email/runner && go test -race ./...)   # fake SMTP server: happy,
# dedup, disconnect-after-DATA→unknown, RCPT refuse→retry, STARTTLS verified
# + unverified reject, AUTH, header injection, attachment tamper, restart

printf '%s\n' '{"api_version":"soot/v1","hook":"tool.call","soot":"helper","operation":"email_send","input":{"to":["a@x.com"],"subject":"s","text":"b"}}' \
  | EMAIL_BINDING='{"server":"127.0.0.1","port":2525,"tls":"none","from":"a@x.com","journal":"/tmp/j"}' \
  plugins/email/bin/soot-email send
```

Fixture ở `fixtures/`: chạy `fixtures/serve.mjs` (SMTP test server Node
stdlib trên `127.0.0.1:2525`) rồi:

```sh
cd plugins/email/fixtures
SOOT_TEST_EMAIL_BINDING="$(cat binding.example.json)" SOOT_TEST_ARTIFACT_STORE=/tmp/artifact-store soot check --secrets --config deployment.json
```

Runner không phụ thuộc repo Soot private. Từ plugin đã cài: `(cd runner && go build -o ../bin/soot-email .)`; cài plugin không build/chạy runner hoặc cấp quyền. Fixture trong checkout Forge dùng binary do operator tự build/copy, không có binary hay dữ liệu cục bộ trong release.

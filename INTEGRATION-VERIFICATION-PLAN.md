# Kế hoạch kiểm tra tích hợp Web 06–10

> **Nhánh:** `feat/web-registration-payments-integration`  
> **Cập nhật:** 2026-12-18
> **Mục đích:** Checklist để con người kiểm tra từng feature sau khi tích hợp HTTP, ghi nhận lỗi và feedback lại để sửa.

## 1. Trạng thái hiện tại

**Chưa tích hợp toàn bộ và chưa refactor xong.**

| #   | Feature                         | Code tích hợp                                                | Automated checks                                | Kiểm tra target         | Refactor                                          |
| --- | ------------------------------- | ------------------------------------------------------------ | ----------------------------------------------- | ----------------------- | ------------------------------------------------- |
| 06  | `web-ticket-wallet`             | Đã xong (commits `685b802`, `3d002fc`, `1f396c1`, `fd1ca57`) | `PASS` — `npm run verify` (45 files, 324 tests) | `ACCEPTED` — 2026-12-18 | Đã xong                                           |
| 07  | `web-free-registration`         | Đã xong (adapter + `workshopId`)                             | `PASS` — `npm run verify` (47 files, 346 tests) | `ACCEPTED` — 2026-12-20 | Đã xong                                           |
| 08  | `web-paid-registration`         | Đã xong (adapter + Stripe Elements)                          | `PASS` — `npm run verify` (48 files, 357 tests) | `NOT_RUN` — chờ kiểm tra target | Chưa                                              |
| 09  | `web-registration-cancellation` | Đã xong (cancel + reconcile)                                 | `PASS` — `npm run verify` (48 files, 354 tests) | `NOT_RUN` — chờ kiểm tra target | Chưa                                              |
| 10  | `web-payment-history`           | Đã xong (adapter + metadata)                                 | `PASS` — `npm run verify` (48 files, 351 tests) | `NOT_RUN` — chờ kiểm tra target | Chưa                                              |

**Refactor hiện tại chỉ là refactor nội bộ cần thiết cho feature 06** (tách HTTP adapter, dùng chung session/transport, đổi active lookup sang `workshopId`). **Chưa chạy giai đoạn rà soát/refactor toàn bộ 06–10**, vì giai đoạn đó chỉ có ý nghĩa sau khi cả 5 feature được tích hợp và bạn xác nhận từng feature.

## 2. Cách dùng kế hoạch này

1. Làm theo phần **Chuẩn bị chung**.
2. Kiểm tra feature theo thứ tự 06 → 07 → 08 → 09 → 10.
3. Mỗi mục có ID dạng `F06-UI-01`, `F07-ERR-02`… Khi phát hiện lỗi, ghi lại **ID + kỳ vọng + thực tế + ảnh/chụp màn hình + Network/Console + môi trường**.
4. Chỉ chuyển sang feature tiếp theo sau khi feature trước được bạn xác nhận hoặc các lỗi được sửa và kiểm tra lại.
5. Các mục ghi `BLOCKED` không phải lỗi code; chúng đang chờ quyết định sản phẩm hoặc môi trường.

Mẫu feedback:

```text
ID: F07-ERR-00
Môi trường: http://localhost, Chromium, 1440px, EN
Kỳ vọng: ...
Thực tế: ...
Bước tái hiện: ...
Network/Console: ...
Ảnh: ...
```

## 3. Chuẩn bị chung

### 3.1 Môi trường

- [x] Backend + database đang chạy và truy cập được qua `http://localhost` (Nginx/Docker theo môi trường dự án).
- [x] `apps/web` có `VITE_API_BASE_URL=http://localhost` trong cấu hình môi trường local. Không hardcode cổng `8080`.
- [x] Chạy web: `cd apps/web` rồi `npm run dev`.
- [x] Có tài khoản `STUDENT` đã xác thực; có thêm tài khoản `ORGANIZER`/`STAFF` để kiểm tra phân quyền.
- [x] Có dữ liệu workshop: ít nhất một workshop miễn phí còn chỗ, một workshop trả phí còn chỗ, một workshop đã kết thúc và nếu có thể một workshop đầy chỗ.
- [x] Có sẵn DevTools: Network, Console, Application/Storage.
- [x] Kiểm tra tối thiểu ở 1440px, 768px, 390px và 320px; EN/VI; light/dark.
- [x] Không dùng thanh toán thật/live charge nếu chưa được cho phép rõ ràng.

### 3.2 Lệnh kiểm tra tự động

Chạy trong `apps/web`:

```powershell
npm run verify
```

Chạy riêng khi đang sửa một feature:

```powershell
npm test -- --run <đường-dẫn-test>
```

Chạy browser regression khi môi trường Playwright sẵn sàng:

```powershell
npm run test:e2e
```

`npm run verify` gồm ESLint, TypeScript, Vitest và production build. Không đánh dấu `PASS` nếu lệnh chưa thực sự chạy.

### 3.3 Kiểm tra chung cho mọi feature

- [x] **Auth:** chưa đăng nhập thì được đưa tới đăng nhập; sau khi đăng nhập quay lại đúng trang đang xem.
- [x] **Session hết hạn:** khi token hết hạn, app refresh một lần; nếu refresh thất bại thì chuyển sign-in và quay lại đúng `next` hợp lệ.
- [x] **Role:** `STUDENT` thấy chức năng của mình; `ORGANIZER`/`STAFF` không thấy action của student.
- [x] **Network:** request có `Authorization: Bearer …`; không có token/secret trong URL.
- [x] **Offline/timeout:** UI báo lỗi có thể thử lại, không hiển thị dữ liệu giả là thành công.
- [x] **Retry:** thao tác ghi (đăng ký/hủy/thanh toán) không tự retry; retry do người dùng bấm và dùng lại idempotency key khi được phép.
- [x] **Double submit:** bấm nhanh nhiều lần không tạo request/đơn thứ hai.
- [x] **Stale response:** đổi tab/filter/route rồi response cũ về muộn không ghi đè màn hình hiện tại.
- [x] **i18n:** EN/VI đầy đủ; ngày giờ, tiền tệ dùng `Intl`, không bị cắt nhãn.
- [x] **A11y:** Tab/Shift+Tab hợp lý, Escape đóng dialog, focus trả về trigger, có thông báo lỗi cho screen reader.
- [x] **Responsive:** không có horizontal scroll cấp trang ở 320/390/768/1440px.
- [x] **Storage:** QR payload/signature, `paymentClientSecret`, token, payment data không bị ghi vào URL/log/localStorage ngoài session store đã duyệt.
- [x] **Console:** không có lỗi runtime hoặc warning bất thường do feature gây ra.

---

## 4. Feature 06 — `web-ticket-wallet`

**Trạng thái:** `ACCEPTED` ngày 2026-12-18. Code đã tích hợp, automated checks đã pass và bạn đã hoàn tất checklist target cho feature 06. Refactor nội bộ đã pass (`npm run format:check`, `npm run verify`, 45 files / 324 tests) và được bạn xác nhận ngày 2026-12-18.

**Phạm vi:** `/tickets`, `/tickets/:id`, active registration, QR/download, trạng thái wallet.

### 4.1 Chuẩn bị dữ liệu

- [x] Tài khoản student có:
  - một registration `CONFIRMED` chưa kết thúc (có QR),
  - một registration `PENDING` (nếu backend cho phép),
  - một registration đã kết thúc,
  - nếu có thể: một `CANCELED`/`FAILED`,
  - ít nhất 4 bản ghi để kiểm tra Load more.
- [x] Có một registration id không thuộc tài khoản hiện tại để thử quyền sở hữu.

### 4.2 UI checklist

- [x] `F06-UI-01` `/tickets` mở tab **Upcoming** mặc định.
- [x] `F06-UI-02` Upcoming chỉ chứa workshop chưa kết thúc, sắp xếp sớm nhất trước; Past chỉ chứa đã kết thúc, mới nhất trước.
- [x] `F06-UI-03` Mỗi card hiển thị title, thời gian + timezone, địa điểm (hoặc để trống có kiểm soát khi wire không có), status.
- [x] `F06-UI-04` Chuyển tab bằng chuột và bàn phím; đúng panel/count; focus theo tab pattern.
- [x] `F06-UI-05` Quay lại từ detail giữ tab, danh sách đã tải và vị trí nếu có thể.
- [x] `F06-UI-06` Empty state:
  - [x] không có registration nào,
  - [x] không có Upcoming,
  - [x] không có Past.
        Mỗi trạng thái có hướng dẫn/Discover phù hợp.
- [x] `F06-UI-07` `Load more` nối thêm, không trùng; nếu trang sau lỗi thì giữ item đã có và có Retry.
- [x] `F06-UI-08` Lỗi list/offline/slow hiển thị trạng thái retry; Retry giữ nguyên tab/filter hiện tại.
- [x] `F06-UI-09` Mở detail từ card và mở trực tiếp `/tickets/:id` đều hiển thị đúng sự kiện/registration.
- [x] `F06-UI-10` Detail `CONFIRMED` chưa kết thúc hiển thị QR inline, có mô tả accessible.
- [x] `F06-UI-11` Download QR tạo file ảnh; nếu download thất bại, ticket vẫn còn và có thông báo lỗi.
- [x] `F06-UI-12` `PENDING`/`FAILED`/`CANCELED` không có QR/download; copy không ngụ ý đã thanh toán/đã xác nhận.
- [x] `F06-UI-13` `CONFIRMED` đã kết thúc không có QR/download; có thông báo “đã kết thúc”.
- [x] `F06-UI-14` Id không tồn tại, id của người khác, id sai định dạng cho **cùng một** trạng thái unavailable, không lộ dữ liệu.
- [x] `F06-UI-15` Nút quay lại wallet rõ ràng, label đúng.
- [x] `F06-UI-16` EN/VI, light/dark, 320/390/768/1440px không tràn ngang; QR đủ tương phản/kích thước.

### 4.3 Behavior/API checklist

- [x] `F06-API-01` `GET /api/v1/registrations/me?size=100` được gọi; nếu `hasMore=true` thì follow cursor đến hết (có giới hạn an toàn).
- [x] `F06-API-02` Metadata workshop được lấy từ `GET /api/v1/workshops/{workshopId}`:
  - [x] workshop published: có slug/timezone/location,
  - [x] workshop 404/không publish: fallback `slug: null`, timezone mặc định `Asia/Ho_Chi_Minh`, location rỗng,
  - [x] request metadata không gửi bearer token (public read),
  - [x] cache theo `workshopId` không gọi lặp lại vô ích.
- [x] `F06-API-03` List không trả price snapshot; UI không hiển thị giá hiện tại như giá đã khóa.
- [x] `F06-API-04` Detail `GET /api/v1/registrations/{id}`:
  - [x] QR chỉ khi `status=CONFIRMED` và đủ payload/signature/issuedAt,
  - [x] thiếu một field QR thì `ticket: null`,
  - [x] `403`, `404`, `400`, body malformed, studentId khác đều thành unavailable.
- [x] `F06-API-05` `401` được refresh một lần; refresh thất bại trả `session-expired` và xóa session.
- [x] `F06-API-06` Network fail → offline; timeout/5xx/malformed → error/unavailable đúng loại; không tự retry.
- [x] `F06-API-07` Download session check dùng session hiện tại, không gọi endpoint riêng; session sai/hết hạn thì không cho download.
- [x] `F06-API-08` `now()` dùng đồng hồ browser/clock inject, không dùng thời gian fixture.
- [x] `F06-API-09` Đăng xuất hoặc đổi tài khoản không còn thấy dữ liệu/QR của student trước.

### 4.4 Automated checks

- [x] `npm test -- --run src/features/registrations/data/http/walletService.test.ts`
- [x] `npm test -- --run src/app/services/composition.test.ts`
- [x] `npm test -- --run src/features/registrations` (mock/component regressions)
- [x] `npm run verify`

### 4.5 Điểm cần biết khi kiểm tra

- Snapshot giá không có trên wire nên detail tích hợp **không hiển thị** `priceAtRegistration`/`currency`; đây là quyết định đã chốt, không phải lỗi.
- Danh sách phải tải hết cursor rồi chia tab/tổng hợp ở client; vì vậy số request tăng theo dữ liệu.
- Target manual, zoom 200%, screen reader thực tế và quét QR thật vẫn `NOT_RUN`.

---

## 5. Feature 07 — `web-free-registration`

**Trạng thái:** code đã tích hợp; automated checks đã pass (`npm run verify`, 45 files / 330 tests); cần bạn kiểm tra trên target theo checklist dưới đây.

**Phạm vi:** đăng ký workshop miễn phí từ `/workshops/:slug`, dialog xác nhận, active state, ticket sau đăng ký.

### 5.1 Chuẩn bị dữ liệu

- [x] Workshop published, `price = 0`, `seats > 0`, chưa bắt đầu.
- [x] Student chưa có registration active cho workshop đó.
- [x] Workshop `price > 0` để kiểm tra action miễn phí không xuất hiện.
- [x] Workshop `seats = 0` để kiểm tra hết chỗ.
- [x] Tài khoản organizer/staff và trạng thái chưa đăng nhập.

### 5.2 UI checklist

- [x] `F07-UI-01` Visitor thấy **Sign in to continue**, quay lại đúng workshop sau đăng nhập.
- [x] `F07-UI-02` Student đủ điều kiện thấy số chỗ tham khảo và **Register for free**.
- [x] `F07-UI-03` Student đã có `PENDING`/`CONFIRMED` thấy status và **View ticket**, không thấy nút đăng ký.
- [x] `F07-UI-04` Workshop trả phí không hiện action miễn phí; workshop đầy chỗ hiện 0 seats và không có nút.
- [x] `F07-UI-05` Organizer/staff không thấy action student.
- [x] `F07-UI-06` Dialog đúng: title, ngày giờ + timezone, địa điểm, phí **Free**, Cancel, Confirm registration; focus trap, Escape, focus restore.
- [x] `F07-UI-07` Đang gửi: nút disabled/loading, click lặp không tạo request thứ hai; Escape/backdrop không làm mất trạng thái mơ hồ.
- [x] `F07-UI-08` Thành công: success state, **View ticket** → `/tickets/<id>`, **Close**; wallet và `/tickets/<id>` hiển thị vé `CONFIRMED` + QR.
- [x] `F07-UI-09` Capacity full: dialog vẫn mở, alert đúng, có Close; detail cập nhật tình trạng chỗ.
- [x] `F07-UI-10` Already registered/schedule overlap: alert đúng; nếu biết id thì có View ticket.
- [x] `F07-UI-11` Rate limit/unavailable/offline: alert bền, hướng dẫn retry, nút Retry dùng lại cùng idempotency key.
- [x] `F07-UI-12` Session expired: đóng dialog, tới `/login?next=/workshops/<slug>`.
- [x] `F07-UI-13` 320/390/768/1440px; EN/VI; light/dark; không tràn ngang.

### 5.3 Behavior/API checklist

- [x] `F07-API-01` POST `/api/v1/registrations` gửi `{ workshopId }` thật từ discovery và `Idempotency-Key` UUID, không gửi slug thay cho id.
- [x] `F07-API-02` `201 CONFIRMED` map thành registration detail đầy đủ từ response + workshop snapshot; `priceAtRegistration = 0`; QR chỉ khi đủ field.
- [x] `F07-API-03` Advisory seats lấy lại từ public workshop detail hoặc snapshot đã duyệt; không bịa số server.
- [x] `F07-API-04` Retry lỗi tạm thời dùng đúng key cũ; đóng/mở dialog tạo key mới; mutation không tự retry.
- [x] `F07-API-05` `409` phân biệt in-flight / already registered / capacity full; `422` phân biệt overlap / not published / already started / paid-workshop; `403`, `404`, `429`, `401`, `5xx`, timeout, network, malformed map đúng result.
- [x] `F07-API-06` Active lookup dùng `workshopId`, trả `PENDING`/`CONFIRMED` hoặc `null`; reload trang vẫn thấy active state.
- [x] `F07-API-07` Không lưu QR/idempotency key vào URL/log/storage; lỗi không bị biến thành success.
- [x] `F07-API-08` Sau đăng ký, `/tickets` và `/tickets/:id` đọc canonical từ server, không dựa vào dữ liệu tự tạo.

### 5.4 Automated checks (sau khi tích hợp)

- [x] Adapter tests: success + QR + tất cả nhánh lỗi + idempotency.
- [x] Component tests: action/dialog/loading/success/error/session.
- [x] Active lookup/route/composition tests.
- [x] `npm run verify`.

### 5.5 Rủi ro/open items

- Cần thêm `workshopId` vào input/dialog free.
- `201` thiếu metadata đầy đủ và `advisorySeatsRemaining`; phải compose/refresh theo mapping đã duyệt.
- Phân loại lỗi dựa vào problem `detail`; wording lạ phải về non-success an toàn.

---

## 6. Feature 08 — `web-paid-registration`

**Trạng thái:** chưa tích hợp. **Một phần bị chặn bởi quyết định sản phẩm.**

**Phạm vi:** đặt chỗ workshop trả phí, thanh toán, xác nhận canonical, resume pending, ticket.

### 6.1 Điều kiện chặn

- [ ] `BLOCKED — MOCK acceptance`: chưa có xác nhận con người cho MOCK acceptance của capability này.
- [ ] `BLOCKED — Payment capture UI/config`: MOCK hiện không có card fields; cần quyết định dùng Stripe Payment Element/card form hay redirect/hosted flow, copy/layout và public publishable key.
- [ ] `BLOCKED — Pending resume`: contract không trả lại `paymentClientSecret` khi resume một reservation `PENDING` đã mất handle; cần quyết định contract/backend hoặc UX.
- [ ] `BLOCKED — Live payment`: chỉ kiểm tra thanh toán thật khi có môi trường test provider và cho phép rõ ràng.

Không được giả lập xác nhận thanh toán ở client để “pass” các mục `BLOCKED`.

### 6.2 UI checklist

- [ ] `F08-UI-01` Visitor workshop trả phí thấy giá và **Sign in to continue**; quay lại đúng workshop.
- [ ] `F08-UI-02` Student đủ điều kiện thấy số chỗ tham khảo và **Reserve a seat**.
- [ ] `F08-UI-03` Student có `PENDING` thấy pending + **Continue payment**, không thấy reserve lần hai.
- [ ] `F08-UI-04` Student có `CONFIRMED` thấy confirmed + **View ticket**, không thấy reserve.
- [ ] `F08-UI-05` Full/started/unpublished/non-student: trạng thái phù hợp, không có action trả phí.
- [ ] `F08-UI-06` Dialog Reserve: title, thời gian + timezone, địa điểm, price/currency, progress Reserve hiện tại, Cancel, Reserve seat.
- [ ] `F08-UI-07` Đang reserve: disabled/loading, click lặp không tạo request thứ hai; không đóng dialog khi đang bay.
- [ ] `F08-UI-08` Reserved `PENDING`: reference, số tiền/currency đã khóa, expiry notice, progress Reserve xong/Pay hiện tại, **Pay {amount}**, **không QR/ticket**.
- [ ] `F08-UI-09` Đang pay: busy/disabled, không tạo attempt thứ hai.
- [ ] `F08-UI-10` Processing `pending`: waiting state, **Check status**, **Close**, expiry notice; vẫn không ticket.
- [ ] `F08-UI-11` Confirmed: success, Ticket current, **View ticket**, **Close**; ticket có QR trong wallet/detail.
- [ ] `F08-UI-12` Failed: alert lỗi accessible, no ticket, **Try again** tạo reservation mới với key mới, **Close**.
- [ ] `F08-UI-13` Timed out/uncertain: expiry/uncertain, **Check status**, **Close**; chỉ canonical `CONFIRMED` mới mở ticket.
- [ ] `F08-UI-14` Reserve errors: capacity full/already registered/overlap/in-flight/rate limit/unavailable/offline giữ dialog, copy đúng, chỉ lỗi tạm thời cho retry cùng key.
- [ ] `F08-UI-15` Session expired: đóng dialog, `/login?next=/workshops/<slug>`.
- [ ] `F08-UI-16` Keyboard/responsive/EN-VI/light-dark như các feature trước.

### 6.3 Behavior/API checklist

- [ ] `F08-API-01` POST gửi `{ workshopId }` + idempotency key; `201 PENDING` map reservation với `priceAtRegistration`, `currency`, `paymentClientSecret` chỉ trong memory.
- [ ] `F08-API-02` `paymentClientSecret` không xuất hiện trong URL, log, localStorage/sessionStorage, analytics; đóng dialog thì mất handle.
- [ ] `F08-API-03` Provider success **không** tự tạo ticket; phải đọc `GET /api/v1/registrations/{id}` để lấy canonical `CONFIRMED`, QR chỉ từ response này.
- [ ] `F08-API-04` Check status:
  - [ ] `CONFIRMED` → success + ticket,
  - [ ] `PENDING` → waiting, không ticket,
  - [ ] `FAILED` → failure + Try again,
  - [ ] lỗi/401/offline map đúng.
- [ ] `F08-API-05` Reserve lỗi `409`/`422`/`403`/`404`/`429`/`5xx`/timeout/network/malformed map đúng; already-registered resolve id qua active lookup.
- [ ] `F08-API-06` Retry transient dùng cùng key; terminal failure/fresh attempt dùng key mới; không auto-retry mutation.
- [ ] `F08-API-07` Resume `PENDING`: nếu không có handle, UI không bịa khả năng thanh toán; hiển thị đúng quyết định đã duyệt (status check hoặc yêu cầu đặt lại).
- [ ] `F08-API-08` Advisory seats refresh từ public detail/snapshot; không bịa.
- [ ] `F08-API-09` Không hiển thị unmasked provider ref/card data; không log payload thanh toán.

### 6.4 Automated checks (sau khi tích hợp)

- [ ] Adapter tests: success, handle-sensitive, tất cả lỗi, malformed, session.
- [ ] Component tests với provider boundary mock + canonical read; không gọi Stripe thật.
- [ ] Dialog/action/resume/active lookup/composition tests.
- [ ] `npm run verify`.

### 6.5 Câu hỏi cần bạn quyết trước khi làm tiếp

1. Payment capture dùng **Stripe Payment Element** trong dialog hay **redirect/hosted checkout**?
2. Khi mất `paymentClientSecret` của reservation `PENDING`, chọn **chỉ Check status** hay **tạo reservation mới** sau khi reservation cũ hết hạn?
3. Bạn xác nhận MOCK acceptance của feature 08 ở đâu/phiên bản nào?

---

## 7. Feature 09 — `web-registration-cancellation`

**Trạng thái:** chưa tích hợp.

**Phạm vi:** hủy registration đủ điều kiện từ `/tickets/:id`, reason, refund summary, reconcile wallet.

### 7.1 Chuẩn bị dữ liệu

- [ ] Registration `CONFIRMED` chưa bắt đầu, miễn phí.
- [ ] Registration `CONFIRMED` chưa bắt đầu, trả phí (chỉ hủy khi được phép; tránh refund thật nếu chưa authorize).
- [ ] Registration `PENDING`, `FAILED`, `CANCELED`.
- [ ] Registration đã bắt đầu/kết thúc.
- [ ] Registration của student khác để thử quyền sở hữu.

### 7.2 UI checklist

- [ ] `F09-UI-01` Chỉ `CONFIRMED` chưa bắt đầu mới có **Cancel Registration**.
- [ ] `F09-UI-02` `PENDING`/`FAILED`/`CANCELED`/đã bắt đầu/kết thúc không cho submit; có giải thích phù hợp.
- [ ] `F09-UI-03` Dialog xác nhận hiển thị đúng workshop/registration; với paid hiển thị refund 100% trước khi xác nhận.
- [ ] `F09-UI-04` Reason tùy chọn: trống hợp lệ; trim; >1000 ký tự bị chặn với lỗi inline; không gửi khi trống.
- [ ] `F09-UI-05` Đang gửi: disabled/loading, không double submit.
- [ ] `F09-UI-06` Thành công free: status `CANCELED`, QR/download biến mất ngay; danh sách `/tickets` không còn trạng thái `CONFIRMED`/QR cũ.
- [ ] `F09-UI-07` Thành công paid: success có refund summary đúng amount/currency; không hiển thị refund id.
- [ ] `F09-UI-08` Conflict/state change: thông báo rejection và UI reconcile sang trạng thái canonical mới.
- [ ] `F09-UI-09` Lỗi tạm thời/offline: giữ reason đã nhập, cho Retry, không mất idempotency key.
- [ ] `F09-UI-10` Session expired: tới `/login?next=/tickets/:id`, không tự submit lại sau đăng nhập.
- [ ] `F09-UI-11` 403/404/id malformed cho cùng trạng thái unavailable, không lộ registration tồn tại hay của người khác.
- [ ] `F09-UI-12` Keyboard/EN-VI/light-dark/responsive.

### 7.3 Behavior/API checklist

- [ ] `F09-API-01` POST `/api/v1/registrations/{id}/cancel` gửi idempotency key UUID và `{ reason }` chỉ khi có nội dung sau trim.
- [ ] `F09-API-02` `200 CANCELED` map detail đầy đủ bằng cách merge response cancel + canonical detail/last-known snapshot; `ticket: null`.
- [ ] `F09-API-03` Refund chỉ hiển thị khi response có `refund`; không bịa refund cho free hoặc khi thiếu field.
- [ ] `F09-API-04` `422` transition rejection đọc canonical detail để reconcile; `422` reason validation hiển thị inline.
- [ ] `F09-API-05` `409` in-flight/`429` giữ key và cho retry theo guidance; không báo thành công.
- [ ] `F09-API-06` `401` refresh một lần; thất bại → session-expired; `5xx`/timeout/network/malformed → non-success đúng loại.
- [ ] `F09-API-07` Sau cancel, quay lại wallet đọc canonical, không dùng cache cũ; không lộ snapshot của student khác sau đổi tài khoản.
- [ ] `F09-API-08` Không lưu reason/QR/key vào URL/log/storage ngoài phạm vi cho phép.

### 7.4 Automated checks

- [ ] Adapter tests: free/paid success, refund, QR removal, merge detail, transition reconcile, 403/404, retry, session, malformed.
- [ ] Component tests: dialog/detail/wallet return.
- [ ] Composition/cache isolation tests.
- [ ] `npm run verify`.

### 7.5 Open items

- Cần chốt mapping cho `403`/`404` (unavailable) và `409`/`429` (generic error/unavailable + giữ key).
- MOCK acceptance/bundle approval của feature này chưa được ghi nhận đầy đủ; cần bạn xác nhận trước nghiệm thu cuối.
- Refund thật cần authorization riêng.

---

## 8. Feature 10 — `web-payment-history`

**Trạng thái:** chưa tích hợp.

**Phạm vi:** `/payments`, filter, load more, `/payments/:id`.

### 8.1 Chuẩn bị dữ liệu

- [ ] Student có nhiều payment trạng thái `PENDING`, `COMPLETED`, `FAILED`, `REFUNDED`.
- [ ] Có payment gắn registration; workshop tương ứng còn published.
- [ ] Có trường hợp workshop đã unpublish/delete để kiểm tra fallback title/slug.
- [ ] Có payment id của student khác và id malformed.

### 8.2 UI checklist

- [ ] `F10-UI-01` `/payments` hiển thị payment mới nhất trước.
- [ ] `F10-UI-02` Mỗi dòng có workshop title, amount/currency format `Intl`, status badge, masked ref dạng `••••xxxx`, `statusOccurredAt`, `createdAt`.
- [ ] `F10-UI-03` Không có payment: empty state giải thích và có **Discover**, **My Tickets**.
- [ ] `F10-UI-04` Filter All/PENDING/COMPLETED/FAILED/REFUNDED cập nhật URL query, reset cursor, chỉ hiện đúng dữ liệu.
- [ ] `F10-UI-05` Filter không có kết quả có empty state + **Show all payments**.
- [ ] `F10-UI-06` `hasMore=true` có **Load more**; append không trùng; continuation lỗi giữ item cũ và có Retry.
- [ ] `F10-UI-07` Mở item hoặc `/payments/:id`: đủ facts, masked ref, giải thích status, link registration `/tickets/:registrationId`, link workshop chỉ khi có slug.
- [ ] `F10-UI-08` **Back to Payment History** giữ filter/danh sách đã tải.
- [ ] `F10-UI-09` Malformed/unknown/foreign paymentId → cùng một unavailable/not-found, chỉ có đường về `/payments`.
- [ ] `F10-UI-10` Lỗi/rate limit/offline/slow: Retry dùng đúng filter/cursor/id; response cũ không ghi đè view mới.
- [ ] `F10-UI-11` Workshop không publish/không resolve được: title fallback rõ ràng, không link hỏng, `workshopSlug: null`.
- [ ] `F10-UI-12` EN/VI, light/dark, 320/390/768/1440px; keyboard/focus/contrast.

### 8.3 Behavior/API checklist

- [ ] `F10-API-01` `GET /api/v1/payments/me` gửi status/cursor/size hợp lệ; cursor gắn đúng filter hiện tại.
- [ ] `F10-API-02` Parse items/cursor/hasMore; `nextCursor=null` khi hết; giữ ordering mới nhất.
- [ ] `F10-API-03` Metadata workshop resolve bằng `registration.workshopId` qua public detail; cache theo session; fallback title/slug an toàn, không bịa.
- [ ] `F10-API-04` `providerReferenceMasked` chỉ hiển thị nguyên dạng; không unmask/log/lưu storage.
- [ ] `F10-API-05` Detail id malformed bị chặn client-side; `400`/`404`/unknown/foreign collapse thành unavailable.
- [ ] `F10-API-06` `401` → unauthorized + sign-in return preserving filter/route; `403` → forbidden; `429`/`400`/`422`/`5xx`/timeout/network/malformed map đúng.
- [ ] `F10-API-07` Abort signal khi đổi route/filter không tạo false offline/error; stale guard hoạt động.
- [ ] `F10-API-08` `paymentViewCache` trong memory, clear khi sign-out/đổi tài khoản; không leak dữ liệu student khác.
- [ ] `F10-API-09` Không ghi payment data vào URL ngoài id, không persist ra browser storage.

### 8.4 Automated checks

- [ ] Adapter tests: list/filter/cursor/detail, invalid/foreign, organizer shape, abort, malformed, metadata fallback.
- [ ] Component tests: list/filter/load more/detail/empty/error.
- [ ] Composition/cache isolation tests.
- [ ] `npm run verify`.

### 8.5 Open items

- Title/slug workshop không có trên wire; fallback/không link cần được kiểm tra thực tế.
- Playwright regression trước đây từng bị chặn bởi port `4173`; ghi `NOT_RUN` nếu chưa chạy được.

---

## 9. Kiểm tra liên feature sau khi xong 06–10

Chỉ thực hiện sau khi từng feature đã được bạn xác nhận.

### 9.1 Luồng end-to-end

- [ ] `E2E-01` Student đăng nhập → tìm workshop miễn phí → đăng ký → mở ticket QR → thấy trong wallet.
- [ ] `E2E-02` Student đăng nhập → workshop trả phí → reserve → thanh toán test → canonical xác nhận → ticket QR.
- [ ] `E2E-03` Reservation `PENDING` → đóng dialog → mở lại workshop → Continue payment/Check status đúng.
- [ ] `E2E-04` Hủy registration free → QR mất → wallet/list cập nhật `CANCELED`.
- [ ] `E2E-05` Hủy registration paid (trong môi trường được phép) → refund summary → payment history phản ánh đúng trạng thái.
- [ ] `E2E-06` Payment history filter/load more/detail → link sang ticket đúng.
- [ ] `E2E-07` Refresh token hết hạn giữa thao tác → quay lại đúng trang, không tự chạy lại mutation.
- [ ] `E2E-08` Đăng xuất/đổi student → không còn dữ liệu, QR, payment, cache của người trước.
- [ ] `E2E-09` Organizer/staff không truy cập được chức năng student; route guard đúng.
- [ ] `E2E-10` Offline/retry ở từng mutation không tạo bản ghi trùng.

### 9.2 Chất lượng và bảo mật

- [ ] Không có token, QR payload/signature, `paymentClientSecret`, idempotency key, payment payload trong URL/log/localStorage/sessionStorage (trừ token/session store đã duyệt).
- [ ] Không có request tới endpoint ngoài contract trong web runtime.
- [ ] Không hardcode `8080` hoặc secret.
- [ ] Test/CI không cần backend hoặc Stripe thật.
- [ ] Mutation không auto-retry; read chỉ refresh-once-on-401.
- [ ] Lỗi 403/404 không phân biệt được từ phía UI.

### 9.3 Kiểm tra cuối

- [ ] `npm run verify` pass.
- [ ] `npm run test:e2e` pass hoặc ghi rõ `NOT_RUN`/lỗi môi trường.
- [ ] `npm run format:check` pass (nếu repo yêu cầu trước khi commit).
- [ ] Không có thay đổi ngoài phạm vi; MOCK history/evidence vẫn được giữ.
- [ ] Cập nhật `verification.md` của từng feature với command, target, kết quả thực tế.
- [ ] Ghi rõ các mục vẫn `NOT_RUN`: target manual, 200% zoom, screen reader thật, QR scan thật, deployment.

## 10. Biểu mẫu nghiệm thu từng feature

```text
Feature:
Commit/Revision:
Người kiểm tra:
Ngày:
Môi trường (URL, browser, viewport, locale, theme):
Automated checks:
Target manual checks:
Lỗi phát hiện (ID + mô tả):
Mục BLOCKED:
Quyết định: ACCEPTED / CHANGES_REQUIRED / NOT_RUN
Ghi chú:
```

## 11. Thứ tự thực hiện đề xuất

1. Feature 06 đã được bạn kiểm tra và chốt `ACCEPTED` ngày 2026-12-18 (checklist mục 4 đã hoàn tất).
2. Tôi rà soát/refactor nội bộ feature 06, chạy lại automated checks và xác nhận trước khi chuyển feature.
3. Tôi tích hợp feature 07, chạy automated checks, báo evidence; bạn kiểm tra theo mục 5.
4. Lặp lại cho 08, 09, 10; riêng 08 cần chốt các quyết định ở mục 6.5 trước.
5. Sau khi cả 5 feature được xác nhận, tôi mới thực hiện rà soát/refactor toàn bộ và cập nhật kế hoạch kiểm tra cuối.

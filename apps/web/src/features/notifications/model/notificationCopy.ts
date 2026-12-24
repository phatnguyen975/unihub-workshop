import type { NotificationCategory, NotificationItem } from "./notification";

export interface NotificationCopy {
  title: string;
  summary: string;
  category: NotificationCategory;
}

type Locale = "en" | "vi";

function str(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function workshopName(
  payload: Record<string, unknown>,
  locale: Locale,
): string {
  return (
    str(payload, "workshopTitle") ??
    str(payload, "title") ??
    (locale === "vi" ? "một workshop" : "a workshop")
  );
}

export function resolveNotificationCopy(
  item: Pick<NotificationItem, "eventKey" | "payload">,
  locale: Locale,
): NotificationCopy {
  const payload = item.payload ?? {};
  const ws = workshopName(payload, locale);
  const reason = str(payload, "reason");
  const fileName = str(payload, "fileName") ?? str(payload, "filename");
  const isVi = locale === "vi";

  switch (item.eventKey) {
    case "WORKSHOP_REGISTERED":
      return {
        category: "registration",
        title: isVi
          ? "Đăng ký workshop thành công"
          : "Workshop registration confirmed",
        summary: isVi
          ? `Bạn đã đăng ký thành công ${ws}.`
          : `You are registered for ${ws}.`,
      };
    case "WORKSHOP_RESCHEDULED":
      return {
        category: "workshop",
        title: isVi ? "Workshop đã đổi lịch" : "Workshop rescheduled",
        summary: reason
          ? isVi
            ? `${ws} đã đổi lịch. Lý do: ${reason}`
            : `${ws} has a new schedule. Reason: ${reason}`
          : isVi
            ? `${ws} đã được cập nhật lịch mới.`
            : `${ws} has been moved to a new time.`,
      };
    case "WORKSHOP_CANCELED":
      return {
        category: "workshop",
        title: isVi ? "Workshop đã bị hủy" : "Workshop canceled",
        summary: reason
          ? isVi
            ? `${ws} đã bị hủy. Lý do: ${reason}`
            : `${ws} was canceled. Reason: ${reason}`
          : isVi
            ? `${ws} đã bị hủy bởi ban tổ chức.`
            : `${ws} was canceled by the organizer.`,
      };
    case "REGISTRATION_CANCELED":
      return {
        category: "registration",
        title: isVi ? "Đăng ký đã được hủy" : "Registration canceled",
        summary: isVi
          ? `Đăng ký của bạn cho ${ws} đã được hủy.`
          : `Your registration for ${ws} has been canceled.`,
      };
    case "STAFF_ASSIGNED_TO_WORKSHOP":
      return {
        category: "staff",
        title: isVi ? "Phân công phụ trách workshop" : "Assigned to workshop",
        summary: isVi
          ? `Bạn đã được phân công hỗ trợ check-in cho ${ws}.`
          : `You have been assigned to staff ${ws}.`,
      };
    case "STAFF_REVOKED_FROM_WORKSHOP":
      return {
        category: "staff",
        title: isVi
          ? "Thu hồi phân công workshop"
          : "Workshop assignment removed",
        summary: isVi
          ? `Bạn không còn phụ trách ${ws}.`
          : `Your staff assignment for ${ws} was removed.`,
      };
    case "USER_PROVISIONED":
      return {
        category: "account",
        title: isVi ? "Tài khoản đã được khởi tạo" : "Account created",
        summary: isVi
          ? "Tài khoản UniHub của bạn đã sẵn sàng sử dụng."
          : "Your UniHub account is ready to use.",
      };
    case "USER_STATUS_CHANGED":
      return {
        category: "account",
        title: isVi
          ? "Trạng thái tài khoản thay đổi"
          : "Account status updated",
        summary: reason
          ? reason
          : isVi
            ? "Trạng thái tài khoản của bạn vừa được cập nhật."
            : "Your account status has been updated.",
      };
    case "FILE_COMPLETED":
      return {
        category: "file",
        title: isVi ? "Xử lý tệp hoàn tất" : "File processing completed",
        summary: fileName
          ? isVi
            ? `Tệp ${fileName} đã xử lý thành công.`
            : `${fileName} finished processing successfully.`
          : isVi
            ? "Tệp của bạn đã được xử lý xong."
            : "Your file has finished processing.",
      };
    case "FILE_REJECTED":
      return {
        category: "file",
        title: isVi ? "Tệp bị từ chối" : "File processing rejected",
        summary: reason
          ? reason
          : fileName
            ? isVi
              ? `Tệp ${fileName} không thể xử lý.`
              : `${fileName} could not be processed.`
            : isVi
              ? "Một tệp đã tải lên không hợp lệ."
              : "An uploaded file could not be processed.",
      };
    default:
      return {
        category: "system",
        title: isVi ? "Thông báo mới" : "New notification",
        summary:
          reason ??
          (str(payload, "message") ||
            (isVi
              ? "Bạn có một cập nhật mới trên UniHub."
              : "You have a new update on UniHub.")),
      };
  }
}

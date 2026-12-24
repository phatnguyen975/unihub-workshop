export type Locale = "en" | "vi";

const en = {
  "app.name": "UniHub Mobile",
  "app.staffBadge": "STAFF",
  "app.foundationSubtitle":
    "Offline-first check-in foundation is ready for feature implementation.",
  "common.loading": "Loading...",
  "common.retry": "Retry",
  "common.cancel": "Cancel",
  "common.confirm": "Confirm",
  "common.close": "Close",
  "common.offline": "Offline",
  "common.online": "Online",
  "tabs.workshops": "Workshops",
  "tabs.notifications": "Notifications",
  "tabs.account": "Account",
  "errors.network": "Network connection failed. Please check and try again.",
  "errors.unexpected": "Something went wrong. Please try again.",
} as const;

export type TranslationKey = keyof typeof en;

const vi: Record<TranslationKey, string> = {
  "app.name": "UniHub Mobile",
  "app.staffBadge": "NHÂN VIÊN",
  "app.foundationSubtitle":
    "Nền tảng check-in ngoại tuyến đã sẵn sàng để triển khai tính năng.",
  "common.loading": "Đang tải...",
  "common.retry": "Thử lại",
  "common.cancel": "Hủy",
  "common.confirm": "Xác nhận",
  "common.close": "Đóng",
  "common.offline": "Ngoại tuyến",
  "common.online": "Trực tuyến",
  "tabs.workshops": "Workshop",
  "tabs.notifications": "Thông báo",
  "tabs.account": "Tài khoản",
  "errors.network": "Kết nối mạng thất bại. Vui lòng kiểm tra và thử lại.",
  "errors.unexpected": "Đã có lỗi xảy ra. Vui lòng thử lại.",
};

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  vi,
};

export function getTranslations(
  locale: Locale,
): Record<TranslationKey, string> {
  return dictionaries[locale];
}

export function translate(locale: Locale, key: TranslationKey): string {
  return dictionaries[locale][key];
}

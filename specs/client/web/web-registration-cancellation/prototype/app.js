const COPY = {
    en: {
        navDiscover: 'Discover',
        navTickets: 'My Tickets',
        backToTickets: 'Back to My Tickets',
        labelSchedule: 'Schedule',
        labelLocation: 'Location',
        labelRegisteredAt: 'Registered on',
        labelRegistrationId: 'Registration ID',
        cancelSectionTitle: 'Registration Cancellation',
        cancelBtn: 'Cancel Registration',
        qrHeading: 'Entry QR Ticket',
        qrNote: 'Present this code at check-in before the workshop starts.',
        downloadQr: 'Download PNG',
        noQrHeading: 'Ticket Unavailable',
        dialogTitle: 'Cancel Registration?',
        impactHeading: 'What happens when you cancel',
        reasonLabel: 'Cancellation reason (optional)',
        keepBtn: 'Keep Registration',
        confirmBtn: 'Confirm Cancellation',
        confirmingBtn: 'Canceling...',
        eligibleCopy: 'You can cancel this registration before the workshop starts.',
        ineligibleStarted: 'Cancellation is unavailable because the workshop has already started.',
        ineligiblePending: 'Pending registrations cannot be canceled from the wallet.',
        ineligibleCanceled: 'This registration has already been canceled.',
        noQrCanceled: 'This registration is canceled. Your QR ticket is no longer valid.',
        noQrPending: 'Awaiting payment confirmation. No QR ticket has been issued yet.',
        impactSeat: 'Your reserved seat will be released immediately.',
        impactQr: 'Your QR ticket will be permanently invalidated.',
        impactRefund: (amount, currency) => `100% refund (${amount.toFixed(2)} ${currency}) will be initiated.`,
        reasonTooLong: 'Reason must be 1000 characters or fewer after trimming.',
        successFree: 'Registration canceled. Your seat has been released.',
        successPaid: (amount, currency) =>
            `Registration canceled. A 100% refund of ${amount.toFixed(2)} ${currency} has been initiated.`,
        errRejected: 'This registration can no longer be canceled (workshop started or already canceled). State reconciled.',
        errTransient: 'Temporary service error. Your reason is preserved—please retry.',
        errOffline: 'You appear to be offline. Check your connection and retry.',
        errExpired: 'Your session expired. Redirecting to sign-in without submitting cancellation.',
    },
    vi: {
        navDiscover: 'Khám phá',
        navTickets: 'Vé của tôi',
        backToTickets: 'Quay lại Vé của tôi',
        labelSchedule: 'Thời gian',
        labelLocation: 'Địa điểm',
        labelRegisteredAt: 'Ngày đăng ký',
        labelRegistrationId: 'Mã đăng ký',
        cancelSectionTitle: 'Hủy đăng ký',
        cancelBtn: 'Hủy đăng ký',
        qrHeading: 'Mã QR vào cổng',
        qrNote: 'Xuất trình mã này khi check-in trước giờ bắt đầu workshop.',
        downloadQr: 'Tải ảnh PNG',
        noQrHeading: 'Vé không khả dụng',
        dialogTitle: 'Xác nhận hủy đăng ký?',
        impactHeading: 'Hệ quả khi hủy đăng ký',
        reasonLabel: 'Lý do hủy (không bắt buộc)',
        keepBtn: 'Giữ đăng ký',
        confirmBtn: 'Xác nhận hủy',
        confirmingBtn: 'Đang hủy...',
        eligibleCopy: 'Bạn có thể hủy đăng ký này trước khi workshop bắt đầu.',
        ineligibleStarted: 'Không thể hủy vì workshop đã bắt đầu.',
        ineligiblePending: 'Đăng ký đang chờ thanh toán không thể hủy tại đây.',
        ineligibleCanceled: 'Đăng ký này đã được hủy trước đó.',
        noQrCanceled: 'Đăng ký đã hủy. Mã QR không còn hiệu lực.',
        noQrPending: 'Đang chờ xác nhận thanh toán. Chưa có mã QR.',
        impactSeat: 'Chỗ ngồi đã đặt của bạn sẽ được giải phóng ngay lập tức.',
        impactQr: 'Mã QR của bạn sẽ bị vô hiệu hóa vĩnh viễn.',
        impactRefund: (amount, currency) => `Hoàn tiền 100% (${amount.toFixed(2)} ${currency}) sẽ được thực hiện.`,
        reasonTooLong: 'Lý do hủy tối đa 1000 ký tự sau khi bỏ khoảng trắng thừa.',
        successFree: 'Đã hủy đăng ký. Chỗ ngồi của bạn đã được giải phóng.',
        successPaid: (amount, currency) =>
            `Đã hủy đăng ký. Yêu cầu hoàn tiền 100% (${amount.toFixed(2)} ${currency}) đã được ghi nhận.`,
        errRejected: 'Không thể hủy đăng ký (workshop đã bắt đầu hoặc đã hủy). Trạng thái đã được cập nhật.',
        errTransient: 'Lỗi hệ thống tạm thời. Lý do của bạn vẫn được giữ nguyên, vui lòng thử lại.',
        errOffline: 'Bạn đang ngoại tuyến. Vui lòng kiểm tra kết nối và thử lại.',
        errExpired: 'Phiên đăng nhập đã hết hạn. Đang chuyển hướng đăng nhập lại.',
    },
};

const state = {
    locale: 'en',
    theme: 'light',
    registrations: [],
    selectedId: 'e0000001-0000-4000-a000-000000000001',
    outcome: 'success',
    isSubmitting: false,
};

const els = {
    fixtureSelect: document.getElementById('fixture-select'),
    outcomeSelect: document.getElementById('outcome-select'),
    resetBtn: document.getElementById('reset-btn'),
    themeBtn: document.getElementById('theme-btn'),
    localeBtn: document.getElementById('locale-btn'),
    logo: document.getElementById('logo'),
    statusBanner: document.getElementById('status-banner'),
    statusBadge: document.getElementById('status-badge'),
    priceBadge: document.getElementById('price-badge'),
    workshopTitle: document.getElementById('workshop-title'),
    workshopSchedule: document.getElementById('workshop-schedule'),
    workshopLocation: document.getElementById('workshop-location'),
    registrationDate: document.getElementById('registration-date'),
    registrationId: document.getElementById('registration-id'),
    cancelDescription: document.getElementById('cancel-description'),
    openCancelBtn: document.getElementById('open-cancel-btn'),
    qrCard: document.getElementById('qr-card'),
    noQrCard: document.getElementById('no-qr-card'),
    noQrNote: document.getElementById('no-qr-note'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    closeDialogBtn: document.getElementById('close-dialog-btn'),
    dialogDesc: document.getElementById('dialog-desc'),
    impactList: document.getElementById('impact-list'),
    dialogError: document.getElementById('dialog-error'),
    cancelReason: document.getElementById('cancel-reason'),
    reasonCount: document.getElementById('reason-count'),
    reasonError: document.getElementById('reason-error'),
    keepBtn: document.getElementById('keep-btn'),
    confirmCancelBtn: document.getElementById('confirm-cancel-btn'),
    confirmLabel: document.getElementById('confirm-label'),
};

function t(key) {
    return COPY[state.locale][key];
}

function applyLocale() {
    document.documentElement.lang = state.locale;
    els.localeBtn.textContent = state.locale.toUpperCase();
    document.querySelectorAll('[data-i18n]').forEach((node) => {
        const key = node.getAttribute('data-i18n');
        if (typeof COPY[state.locale][key] === 'string') {
            node.textContent = COPY[state.locale][key];
        }
    });
    renderDetail();
}

function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    els.themeBtn.setAttribute('aria-pressed', state.theme === 'dark' ? 'true' : 'false');
    els.logo.src = state.theme === 'dark' ? 'unihub-logo-dark.svg' : 'unihub-logo.svg';
}

function currentRegistration() {
    return state.registrations.find((r) => r.id === state.selectedId);
}

function showBanner(type, message) {
    els.statusBanner.className = `banner ${type}`;
    els.statusBanner.textContent = message;
    els.statusBanner.classList.remove('hidden');
}

function hideBanner() {
    els.statusBanner.classList.add('hidden');
    els.statusBanner.textContent = '';
}

function renderDetail() {
    const reg = currentRegistration();
    if (!reg) return;

    els.workshopTitle.textContent = reg.workshopTitle;
    els.workshopSchedule.textContent = `${reg.startsAt.slice(0, 16).replace('T', ' ')} (${reg.timezone})`;
    els.workshopLocation.textContent = reg.location;
    els.registrationDate.textContent = reg.createdAt.slice(0, 10);
    els.registrationId.textContent = reg.id;

    els.statusBadge.textContent = reg.status;
    els.statusBadge.className = `badge ${reg.status.toLowerCase()}`;
    els.priceBadge.textContent =
        reg.priceAtRegistration > 0 ? `${reg.priceAtRegistration.toFixed(2)} ${reg.currency}` : 'Free';

    if (reg.status === 'CONFIRMED') {
        els.qrCard.classList.remove('hidden');
        els.noQrCard.classList.add('hidden');
    } else {
        els.qrCard.classList.add('hidden');
        els.noQrCard.classList.remove('hidden');
        els.noQrNote.textContent = reg.status === 'CANCELED' ? t('noQrCanceled') : t('noQrPending');
    }

    if (reg.eligible && reg.status === 'CONFIRMED') {
        els.cancelDescription.textContent = t('eligibleCopy');
        els.openCancelBtn.classList.remove('hidden');
    } else {
        els.openCancelBtn.classList.add('hidden');
        if (reg.status === 'CANCELED') {
            els.cancelDescription.textContent = t('ineligibleCanceled');
        } else if (reg.ineligibleReason === 'started') {
            els.cancelDescription.textContent = t('ineligibleStarted');
        } else {
            els.cancelDescription.textContent = t('ineligiblePending');
        }
    }
}

function openDialog() {
    const reg = currentRegistration();
    if (!reg) return;
    els.dialogDesc.textContent = `${reg.workshopTitle} · ${reg.startsAt.slice(0, 10)}`;
    els.impactList.innerHTML = '';
    const items = [t('impactSeat'), t('impactQr')];
    if (reg.priceAtRegistration > 0) {
        items.push(t('impactRefund')(reg.priceAtRegistration, reg.currency));
    }
    items.forEach((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        els.impactList.appendChild(li);
    });

    els.dialogError.classList.add('hidden');
    els.reasonError.classList.add('hidden');
    els.modalBackdrop.classList.remove('hidden');
    els.cancelReason.focus();
}

function closeDialog() {
    if (state.isSubmitting) return;
    els.modalBackdrop.classList.add('hidden');
    els.openCancelBtn.focus();
}

function updateReasonCount() {
    const trimmedLen = els.cancelReason.value.trim().length;
    els.reasonCount.textContent = `${trimmedLen} / 1000`;
    if (trimmedLen <= 1000) {
        els.reasonError.classList.add('hidden');
    }
}

function submitCancellation() {
    if (state.isSubmitting) return;
    const trimmed = els.cancelReason.value.trim();
    if (trimmed.length > 1000) {
        els.reasonError.textContent = t('reasonTooLong');
        els.reasonError.classList.remove('hidden');
        return;
    }

    state.isSubmitting = true;
    els.confirmCancelBtn.disabled = true;
    els.keepBtn.disabled = true;
    els.confirmLabel.textContent = t('confirmingBtn');
    els.dialogError.classList.add('hidden');

    setTimeout(() => {
        state.isSubmitting = false;
        els.confirmCancelBtn.disabled = false;
        els.keepBtn.disabled = false;
        els.confirmLabel.textContent = t('confirmBtn');

        const reg = currentRegistration();
        if (state.outcome === 'success') {
            reg.status = 'CANCELED';
            reg.eligible = false;
            reg.ineligibleReason = 'canceled';
            els.cancelReason.value = '';
            updateReasonCount();
            closeDialog();
            renderDetail();
            const msg =
                reg.priceAtRegistration > 0
                    ? t('successPaid')(reg.priceAtRegistration, reg.currency)
                    : t('successFree');
            showBanner('success', msg);
        } else if (state.outcome === 'rejected') {
            reg.status = 'CANCELED';
            reg.eligible = false;
            reg.ineligibleReason = 'canceled';
            closeDialog();
            renderDetail();
            showBanner('info', t('errRejected'));
        } else if (state.outcome === 'transient') {
            els.dialogError.textContent = t('errTransient');
            els.dialogError.classList.remove('hidden');
        } else if (state.outcome === 'offline') {
            els.dialogError.textContent = t('errOffline');
            els.dialogError.classList.remove('hidden');
        } else if (state.outcome === 'expired') {
            closeDialog();
            showBanner('info', t('errExpired'));
        }
    }, 350);
}

async function loadFixtures() {
    const res = await fetch('fixtures/scenarios.json');
    const data = await res.json();
    state.registrations = structuredClone(data.registrations);
    state.selectedId = els.fixtureSelect.value;
    state.outcome = els.outcomeSelect.value;
    els.cancelReason.value = '';
    updateReasonCount();
    hideBanner();
    applyLocale();
}

els.fixtureSelect.addEventListener('change', () => {
    state.selectedId = els.fixtureSelect.value;
    hideBanner();
    renderDetail();
});
els.outcomeSelect.addEventListener('change', () => {
    state.outcome = els.outcomeSelect.value;
});
els.resetBtn.addEventListener('click', loadFixtures);
els.themeBtn.addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme();
});
els.localeBtn.addEventListener('click', () => {
    state.locale = state.locale === 'en' ? 'vi' : 'en';
    applyLocale();
});
els.openCancelBtn.addEventListener('click', openDialog);
els.closeDialogBtn.addEventListener('click', closeDialog);
els.keepBtn.addEventListener('click', closeDialog);
els.cancelReason.addEventListener('input', updateReasonCount);
els.confirmCancelBtn.addEventListener('click', submitCancellation);
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modalBackdrop.classList.contains('hidden')) {
        closeDialog();
    }
});

applyTheme();
loadFixtures();

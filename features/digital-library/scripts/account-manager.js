/**
 * Authentication diagnostics and audience selection for the Digital Library.
 * Network, Firebase, state, and DOM dependencies are injected by the page.
 */
export function createAccountManager({
    libraryAuth, i18n, workerApiBaseUrl, fetchImpl = fetch,
    modeButtons, authSubmit, authPassword, authStatus, setAuthModeValue,
    audienceButtons, audienceStatus, refreshDiagnosticsButton,
    diagnosticsList, diagnosticsMessage, accountDisplayName, accountEmail,
    accountRole, audienceSelection, publishPanel, loadPublishedItems
}) {
    let diagnosticsRun = 0;

    function setAuthMode(mode) {
        setAuthModeValue(mode);
        modeButtons.forEach(button => {
            button.classList.toggle("active", button.dataset.mode === mode);
        });
        authSubmit.textContent = mode === "login"
            ? i18n.t("interface.dang-nhap")
            : i18n.t("interface.tao-tai-khoan");
        authPassword.autocomplete = mode === "login" ? "current-password" : "new-password";
        authStatus.textContent = "";
    }

    function addDiagnostic(label, value, state = "pending") {
        const row = document.createElement("div");
        row.className = "diagnostic-row";

        const labelElement = document.createElement("span");
        labelElement.className = "diagnostic-label";
        labelElement.textContent = label;

        const valueElement = document.createElement("span");
        valueElement.className = "diagnostic-value";

        const stateElement = document.createElement("span");
        stateElement.className = "diagnostic-state " + state;
        stateElement.textContent = value;
        valueElement.append(stateElement);
        row.append(labelElement, valueElement);
        diagnosticsList.append(row);
    }

    function addDiagnosticValue(label, value) {
        const row = document.createElement("div");
        row.className = "diagnostic-row";

        const labelElement = document.createElement("span");
        labelElement.className = "diagnostic-label";
        labelElement.textContent = label;

        const valueElement = document.createElement("span");
        valueElement.className = "diagnostic-value";
        valueElement.textContent = value || "—";
        row.append(labelElement, valueElement);
        diagnosticsList.append(row);
    }

    async function chooseAudience(audienceType) {
        if (!["guest", "student"].includes(audienceType)) return;
        audienceButtons.forEach(button => button.disabled = true);
        audienceStatus.textContent = i18n.t("interface.ang-luu-lua-chon");
        try {
            const user = libraryAuth.currentUser;
            if (!user) throw new Error("Vui lòng đăng nhập lại.");
            const idToken = await user.getIdToken();
            const response = await fetchImpl(workerApiBaseUrl.replace(/\/$/, "") + "/api/v1/me/audience", {
                method: "POST",
                headers: {
                    authorization: "Bearer " + idToken,
                    "content-type": "application/json",
                    accept: "application/json"
                },
                body: JSON.stringify({ audienceType })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Không thể lưu lựa chọn.");
            audienceStatus.textContent = i18n.t("interface.a-luu-lua-chon-ang-cap-nhat-ho-so");
            await refreshAccountDiagnostics(user);
        } catch (error) {
            audienceStatus.textContent = error.message || i18n.t("interface.co-loi-xay-ra-hay-thu-lai");
        } finally {
            audienceButtons.forEach(button => button.disabled = false);
        }
    }

    async function refreshAccountDiagnostics(user = libraryAuth.currentUser) {
        if (!user) return;
        const runId = ++diagnosticsRun;
        refreshDiagnosticsButton.disabled = true;
        diagnosticsList.replaceChildren();
        diagnosticsMessage.textContent = "Đang kiểm tra Firebase và API...";
        accountDisplayName.textContent = user.displayName || user.email?.split("@")[0] || "Thành viên Thư viện";
        accountEmail.textContent = user.email || "Không có email";
        accountRole.textContent = "ĐANG KIỂM TRA";

        addDiagnostic("Firebase Authentication", "Đã đăng nhập", "ok");
        addDiagnostic("Email verification", user.emailVerified ? "Đã xác minh bạn là loài người" : "Chưa xác minh", user.emailVerified ? "ok" : "error");
        addDiagnosticValue("Firebase UID", user.uid);

        if (!user.emailVerified) {
            addDiagnostic("Firestore profile", "Chưa kiểm tra", "warn");
            addDiagnostic("Cloudflare Worker", "Chưa kiểm tra", "warn");
            addDiagnostic("Role authorization", "Bị chặn", "error");
            diagnosticsMessage.textContent = "Email chưa được xác minh. Hãy xác minh email trước khi sử dụng database thư viện số.";
            refreshDiagnosticsButton.disabled = false;
            return;
        }

        try {
            const healthResponse = await fetchImpl(workerApiBaseUrl.replace(/\/$/, "") + "/health", {
                method: "GET",
                headers: { accept: "application/json" },
                signal: AbortSignal.timeout(10000)
            });
            const healthData = await healthResponse.json().catch(() => ({}));
            const workerOnline = healthResponse.ok && healthData.ok === true;
            addDiagnostic("Cloudflare Worker", workerOnline ? "Health OK" : "Health check failed", workerOnline ? "ok" : "error");
        } catch {
            addDiagnostic("Cloudflare Worker", "Không kết nối được", "warn");
        }

        try {
            const idToken = await user.getIdToken();
            const response = await fetchImpl(workerApiBaseUrl.replace(/\/$/, "") + "/api/v1/me", {
                method: "GET",
                headers: {
                    authorization: "Bearer " + idToken,
                    accept: "application/json"
                },
                signal: AbortSignal.timeout(12000)
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                addDiagnostic("Firestore profile", "Không xác minh được", "error");
                accountRole.textContent = "CHƯA XÁC MINH";
                return;
            }

            const profile = data.user;
            if (data.needsAudienceSelection) {
                audienceSelection.hidden = false;
                publishPanel.hidden = true;
                accountRole.textContent = "CHỌN VAI TRÒ";
                accountRole.dataset.role = "unselected";
                accountRole.dataset.audience = "";
                diagnosticsMessage.textContent = "Tài khoản đã xác minh. Hãy chọn Guest hoặc Student để hoàn tất hồ sơ.";
                return;
            }

            addDiagnostic("Firestore profile", "Đã tìm thấy hồ sơ", "ok");
            audienceSelection.hidden = true;
            const roleLabels = {
                admin: "ADMIN",
                teacher: "TEACHER",
                project_member: "PROJECT MEMBER",
                viewer: profile.audienceType === "guest" ? "GUEST-VIEWER" : "STUDENT-VIEWER",
                student: "STUDENT-VIEWER"
            };
            const roleLabel = roleLabels[profile.role] || "VIEWER";
            accountDisplayName.textContent = profile.displayName || user.displayName || user.email;
            accountRole.textContent = roleLabel;
            accountRole.dataset.role = profile.role || "viewer";
            accountRole.dataset.audience = profile.audienceType || "";
            publishPanel.hidden = !["viewer", "student", "project_member", "teacher", "admin"].includes(profile.role);
            await loadPublishedItems();

            diagnosticsMessage.textContent = "Đã xác minh thành công: Firebase Authentication, Firestore profile và vai trò.";
        } catch {
            addDiagnostic("Role authorization", "Viewer mode", "ok");
            accountRole.textContent = "VIEWER";
        } finally {
            if (runId === diagnosticsRun) refreshDiagnosticsButton.disabled = false;
        }
    }

    function invalidateDiagnostics() {
        diagnosticsRun++;
    }

    return {
        setAuthMode, addDiagnostic, addDiagnosticValue,
        chooseAudience, refreshAccountDiagnostics, invalidateDiagnostics
    };
}

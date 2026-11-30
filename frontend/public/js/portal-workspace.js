const feedback = document.querySelector("#portal-result");
try {
    const notice = sessionStorage.getItem("portal-notice");
    if (notice) {
        sessionStorage.removeItem("portal-notice");
        feedback.textContent = notice;
    }
} catch {
    /* Storage is optional for success messages. */
}
const filters = document.querySelector("#inventory-filters");
filters?.addEventListener("input", () => {
    const query = filters.querySelector("[name=name]")?.value.trim().toLowerCase() || "";
    let count = 0;
    for (const row of document.querySelectorAll("[data-resource]")) {
        row.hidden =
            (query && !row.dataset.name.toLowerCase().includes(query)) ||
            [...filters.querySelectorAll("select")].some(
                (f) => f.value && f.value !== row.dataset[f.name]
            );
        if (!row.hidden) count++;
    }
    const empty = document.querySelector("#filter-empty");
    if (empty) empty.hidden = count !== 0;
});
for (const button of document.querySelectorAll("[data-action]"))
    button.addEventListener("click", async () => {
        if (button.disabled || (button.dataset.confirm && !confirm(button.dataset.confirm))) return;
        button.disabled = true;
        try {
            await api(
                button.dataset.action,
                button.dataset.method || "POST",
                JSON.parse(button.dataset.body || "{}")
            );
            navigateAfter(
                button.dataset.return || location.href,
                button.dataset.success || button.textContent.trim() + " completed."
            );
        } catch (error) {
            showError(feedback, error);
            button.disabled = false;
            feedback.scrollIntoView({ block: "nearest" });
        }
    });
const enable = document.querySelector("#enroll");
enable?.addEventListener("click", async () => {
    enable.disabled = true;
    try {
        const result = await api("/api/auth/2fa/setup", "POST");
        const image = el("img");
        image.alt = "Authenticator enrollment QR code";
        image.src = result.qrCode;
        document.querySelector("#setup-key").replaceChildren(image, el("code", result.manualKey));
        document.querySelector("#enrollment").hidden = false;
        enable.hidden = true;
    } catch (error) {
        showError(feedback, error);
        enable.disabled = false;
    }
});
function updateChoices(form) {
    const fields = form.elements;
    for (const key of ["groupId", "vnetId", "subnetId", "databaseId"]) {
        const select = fields.namedItem(key);
        if (!select) continue;
        const parent = key === "subnetId" ? fields.vnetId : fields.groupId;
        for (const option of [...select.options].slice(1)) {
            const allowed =
                key === "groupId" ||
                (parent?.value &&
                    (key === "subnetId" ? option.dataset.network : option.dataset.group) ===
                        parent.value);
            option.hidden = option.disabled = !allowed;
            if (option.disabled && option.selected) select.value = "";
        }
        form.querySelector('[data-prerequisite="' + key + '"]').hidden = [...select.options].some(
            (o) => o.value && !o.disabled
        );
    }
}
function validateCidr(input) {
    if (!input) return;
    const [address, prefix, ...rest] = input.value.trim().split("/");
    const octets = address.split(".");
    const valid =
        octets.length === 4 &&
        octets.every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && Number(x) <= 255) &&
        /^(0|[1-9]\d?)$/.test(prefix) &&
        Number(prefix) <= 32 &&
        !rest.length;
    const number = octets.reduce((v, x) => v * 256 + Number(x), 0);
    input.setCustomValidity(
        !input.value
            ? ""
            : !valid
              ? "Enter a network and prefix length, for example 192.168.25.0/24."
              : number % 2 ** (32 - Number(prefix))
                ? "Use the first address of the network for this prefix."
                : ""
    );
}
const review = document.querySelector("#review");
if (review) {
    const form = document.querySelector(".record-form");
    function update() {
        updateChoices(form);
        validateCidr(form.elements.cidrBlock);
        review.replaceChildren();
        for (const field of form.querySelectorAll("[name]")) {
            const item = el("div"),
                label = form.querySelector('label[for="' + field.id + '"]').textContent;
            item.append(
                el("dt", label),
                el("dd", field.value ? field.selectedOptions?.[0]?.textContent || field.value : "—")
            );
            review.append(item);
        }
    }
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    update();
}
window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
});

window.addEventListener("focus", () =>
    api("/api/auth/me").catch((error) => showError(feedback, error))
);

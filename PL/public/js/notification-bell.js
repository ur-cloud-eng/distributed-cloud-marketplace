// The API returns the signed-in user's inbox in newest-first order.
(() => {
    const bell = document.querySelector("#notification-bell");
    const toggle = bell.querySelector("summary");
    const badge = bell.querySelector(".notification-count");
    const list = bell.querySelector(".notification-list");
    const status = bell.querySelector(".notification-status");
    const inbox = bell.querySelector(".notification-all").href;
    let messages = [];
    let loading = false;
    let loadFailed = false;

    function updateCount() {
        const unread = messages.filter(message => !message.is_read).length;
        badge.hidden = unread === 0;
        badge.textContent = unread > 99 ? "99+" : String(unread);
        toggle.setAttribute("aria-label", `Notifications, ${unread} unread`);
    }

    function preview(message) {
        const item = el("li");
        const button = el("button");
        button.type = "button";
        button.className = "notification-item";
        button.classList.toggle("unread", !message.is_read);
        button.setAttribute("aria-label", (message.is_read ? "" : "Unread: ") + message.title + ". " + message.message);
        button.append(el("strong", message.title), el("span", message.message));
        button.addEventListener("click", async () => {
            if (message.is_read) return;
            button.disabled = true;
            try {
                await api(`/api/notifications/${message.id}/read`, "PATCH");
                message.is_read = true;
                button.classList.remove("unread");
                button.setAttribute("aria-label", message.title + ". " + message.message);
                updateCount();
                status.textContent = "Marked as read.";
                if (location.pathname === new URL(inbox).pathname) {
                    location.reload();
                }
            } catch (error) {
                status.textContent = error.message;
            } finally {
                button.disabled = false;
            }
        });
        item.append(button);
        return item;
    }

    async function load() {
        if (loading) return;
        loading = true;
        loadFailed = false;
        status.textContent = "Loading notifications…";
        try {
            messages = await api("/api/notifications");
            list.replaceChildren(...messages.slice(0, 5).map(preview));
            updateCount();
            status.textContent = messages.length ? "" : "No notifications yet.";
        } catch (error) {
            loadFailed = true;
            status.textContent = error.message;
        } finally {
            loading = false;
        }
    }

    bell.addEventListener("toggle", () => {
        if (bell.open && loadFailed) load();
    });
    document.addEventListener("click", event => {
        if (!bell.contains(event.target)) bell.open = false;
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && bell.open) {
            bell.open = false;
            toggle.focus();
        }
    });
    load();
})();

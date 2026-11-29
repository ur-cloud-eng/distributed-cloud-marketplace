const { portalContext } = require("../middleware/portalSession");
const { catalog, present } = require("./resources");
const { hostFields, advisorForm } = require("./livePages");
const inventory = require("../../BLL/instances/inventoryService");
const hosts = require("../../BLL/instances/hostService");
const { regionOptions } = require("../../BLL/instances/capacityService");
const earnings = require("../../BLL/finance/providerFinanceService");
const account = require("../../BLL/auth/userService");
const notifications = require("../../BLL/finance/notificationService");
const finance = require("./financePages");
const navigation = {
    customer: [
        ["Overview", ""],
        ["Resources", "/resources"],
        ["Billing", "/billing"],
        ["AI Advisor", "/advisor"],
        ["Account", "/account"]
    ],
    provider: [
        ["Overview", ""],
        ["My Hosts", "/hosts"],
        ["Capacity", "/capacity"],
        ["Earnings", "/earnings"],
        ["Account", "/account"]
    ],
    admin: [
        ["Overview", ""],
        ["Finance", "/finance"],
        ["Pricing", "/pricing"],
        ["Infrastructure", "/infrastructure"],
        ["Account", "/account"]
    ]
};

async function customerPage(key, parts, id) {
    if (key === "advisor" && !parts.length)
        return { view: "customer/advisor", title: "Architecture advisor", form: advisorForm };
    if (!["overview", "resources"].includes(key)) return;
    if (key === "resources" && parts[0] === "create" && parts.length === 1)
        return { view: "customer/resource-catalog", title: "Create a resource", resourceTypes: catalog };
    const rows = present(await inventory.list(id));
    if (!parts.length)
        return {
            view: "customer/resource-list",
            title: key === "overview" ? "Customer overview" : "Resources",
            rows,
            catalog
        };
    if (key !== "resources" || parts.length !== 2) return;
    if (parts[0] === "create") {
        const type = catalog.find((item) => item.slug === parts[1]);
        if (type)
            return {
                view: "customer/resource-create",
                title: "Create " + type.label,
                type,
                rows,
                regions: type.kind === "RESOURCE_GROUP" ? await regionOptions(id) : []
            };
    } else {
        const row = rows.find((item) => item.type.slug === parts[0] && String(item.id) === parts[1]);
        if (row) return { view: "customer/resource-detail", title: row.name, row, rows };
    }
}
async function providerPage(key, parts, id) {
    if (!["overview", "hosts", "capacity"].includes(key)) return;
    if (!parts.length)
        return {
            view: "provider/host-list",
            title:
                key === "hosts" ? "My hosts" : key === "capacity" ? "Provider capacity" : "Provider overview",
            hosts: await hosts.list(id),
            earnings: key === "overview" ? await earnings.getEarningsForProvider(id) : null
        };
    if (key !== "hosts" || parts.length !== 1) return;
    if (parts[0] === "new")
        return {
            view: "provider/host-form",
            title: "Register a host",
            host: null,
            regions: await regionOptions(id),
            hostFields
        };
    if (!/^[1-9]\d*$/.test(parts[0])) return;
    const host = await hosts.get(id, Number(parts[0]));
    return { view: "provider/host-form", title: host.name, host, regions: [], hostFields };
}

module.exports = function mount(app) {
    app.get("/portal", (req, res) => {
        const role = req.session.user?.role;
        res.redirect(Object.hasOwn(navigation, role) ? "/portal/" + role : "/login");
    });
    app.get(["/portal/:role", "/portal/:role/*"], async (req, res) => {
        res.set("Cache-Control", "no-store");
        const user = req.session.user;
        if (!user || !Object.hasOwn(navigation, user.role)) return res.redirect("/login");
        const role = user.role,
            base = "/portal/" + role;
        if (req.params.role !== role) return res.redirect(base);
        const [key = "overview", ...parts] = (req.params[0] || "").split("/").filter(Boolean);
        const locals = {
            role,
            base,
            key,
            navigation: navigation[role],
            sessionContext: portalContext(req),
            currentPath: req.path
        };
        try {
            const failure = await account.checkAuthorization(user.userId, role, [role]);
            if (failure) return res.redirect("/login");
            let page;
            if (key === "account" && !parts.length)
                page = {
                    view: "shared/account",
                    title: "Account & security",
                    profile: await account.getAuthenticatedUser(user.userId),
                    ...(await account.getTwoFactorStatus(user.userId))
                };
            else if (key === "notifications" && !parts.length)
                page = {
                    view: "shared/notifications",
                    title: "Notifications",
                    messages: await notifications.listNotifications({
                        recipientType: role[0].toUpperCase() + role.slice(1),
                        recipientId: user.userId,
                        unreadOnly: req.query.filter === "unread"
                    })
                };
            else if (role === "customer") page = await customerPage(key, parts, user.userId);
            else if (role === "provider") page = await providerPage(key, parts, user.userId);
            if (!page) page = await finance(role, key, parts, user.userId);
            if (!page)
                return res.status(404).render("portal/shared/workspace-layout", {
                    ...locals,
                    view: "shared/page-error",
                    title: "Page not found",
                    message: "This record or page is unavailable in your account."
                });
            res.render("portal/shared/workspace-layout", { ...locals, ...page });
        } catch (error) {
            const status = error.status || 503;
            console.warn("Portal read failed", { page: key, status });
            res.status(status).render("portal/shared/workspace-layout", {
                ...locals,
                view: "shared/page-error",
                title: "Unable to open this page",
                message:
                    status === 404
                        ? "This record is unavailable in your account."
                        : "Please refresh the page to try again."
            });
        }
    });
};

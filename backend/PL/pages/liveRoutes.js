const path = require("path");
const express = require("express");
const pages = require("./livePages");
module.exports = function (app) {
    const frontend = path.resolve(__dirname, "../../../frontend");
    app.set("views", path.join(frontend, "views"));
    app.set("view engine", "ejs");
    app.use("/assets", express.static(path.join(frontend, "public")));
    for (const [url, title] of Object.entries({
        "/": "Cloud resources, made accessible",
        "/about": "About CortexOps",
        "/contact": "Contact",
        "/services": "Cloud services",
        "/pricing": "Pricing"
    })) {
        app.get(url, (req, res) =>
            res.render("public/layout", { title, url, resourceTypes: pages.resourceTypes })
        );
    }
    for (const key of ["login", "register", "verify-email", "resend-verification", "two-factor"]) {
        app.get("/" + key, (req, res) => {
            res.set("Cache-Control", "no-store");
            res.set("Referrer-Policy", "no-referrer");
            if (key === "two-factor" && !req.session.pending2FA) return res.redirect("/login");
            res.render("auth/auth-page", { title: pages.auth[key].title, key, config: pages.auth[key] });
        });
    }
    app.post("/form-unavailable", (req, res) => {
        res.set("Cache-Control", "no-store");
        res.status(400).render("errors/form-submission-error", {
            title: "Form not submitted",
            message:
                "The portal script did not load. Return to the page, refresh it and try again. No changes were saved."
        });
    });
    require("./portalRoutes")(app);
};

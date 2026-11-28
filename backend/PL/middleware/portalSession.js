function protect(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("Origin");
    // APP_BASE_URL is used for email links, not for the origin of the current browser.
    const expected = req.protocol + "://" + req.get("host");
    if (["cross-site", "same-site"].includes(req.get("Sec-Fetch-Site")) || (origin && origin !== expected))
        return res.status(403).json({ error: "Open CortexOps directly to make changes." });
    const mediaType = req.get("Content-Type")?.split(";")[0].trim().toLowerCase();
    if ((mediaType && mediaType !== "application/json") ||
        (!mediaType && req.get("Sec-Fetch-Site") && !origin))
        return res.status(415).json({ error: "Use the CortexOps portal to make changes." });
    next();
}
module.exports = { protect };

const { createHmac } = require('node:crypto');

function portalContext(req) {
    return createHmac('sha256', process.env.SESSION_SECRET).update(req.sessionID).digest('hex');
}

function protect(req, res, next) {
    res.set("Cache-Control", "no-store");
    const previous = req.get('X-Portal-Context');
    if (previous && previous !== portalContext(req)) {
        return res.status(409).json({ error: 'Your sign-in changed. Reopen the portal to continue.', sessionChanged: true });
    }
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
module.exports = { protect, portalContext };

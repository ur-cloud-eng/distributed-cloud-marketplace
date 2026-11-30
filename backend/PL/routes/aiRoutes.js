const { createHmac } = require("node:crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticate, requireRole, handle } = require("../middleware/access");
const { recommend } = require("../../BLL/ai/architectureService");

const router = express.Router();
const customer = [authenticate, requireRole("Customer")];
const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    keyGenerator: req => String(req.user.id),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many recommendations. Please try again later." }
});

router.post("/api/ai/architecture/recommend", customer, limit, handle(async (req, res) => {
    if (!req.is("application/json")) return res.status(415).json({ error: "JSON content is required." });
    res.json(await recommend(req.body.requirements));
}, "Unable to recommend an architecture."));

const activeChats = new Set();
const chatLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: req => String(req.user.id),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many advisor messages. Please try again later." }
});

router.get("/api/advisor/chat", customer, (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ turns: req.session.advisorChat?.turns || [] });
});

router.post("/api/advisor/chat", customer, chatLimit, handle(async (req, res) => {
    if (!req.is("application/json")) return res.status(415).json({ error: "JSON content is required." });
    const prompt = req.body.prompt;
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 4000)
        return res.status(400).json({ error: "Enter a message of up to 4,000 characters." });

    // A stable, opaque ID also covers two tabs starting the first chat simultaneously.
    const id = createHmac("sha256", process.env.SESSION_SECRET)
        .update(JSON.stringify(["advisor", req.user.id, req.sessionID]))
        .digest("hex");
    if (activeChats.has(id))
        return res.status(409).json({ error: "Wait for the current reply before sending another message." });

    activeChats.add(id);
    try {
        const message = prompt.trim();
        const history = req.session.advisorChat?.turns || [];
        const conversation = history.slice(-5).map(({ prompt, reply, plan }) => ({
            prompt,
            reply: reply.slice(0, 1000),
            ...(plan ? { resources: plan.resources, rentalDuration: plan.pricing?.duration } : {})
        }));
        const plan = await recommend(message, conversation);
        const turn = { prompt: message, reply: plan.summary };
        if (plan.status === "recommendation") turn.plan = plan;
        req.session.advisorChat = { turns: [...history, turn].slice(-10) };
        await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
        res.set("Cache-Control", "no-store");
        res.json(turn);
    } finally {
        activeChats.delete(id);
    }
}, "Unable to send the advisor message."));

module.exports = router;

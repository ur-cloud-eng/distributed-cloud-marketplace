const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { handle } = require("../../middleware/access");
const pricing = require("../../../BLL/finance/pricingService");
const { RESOURCE_TYPES, CLOUD_CLASSES } = require("../../../utils/constants");
const { bad } = require("../../../utils/helpers");

const router = express.Router();
router.use(rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many pricing requests. Please try again shortly." }
}));

router.get("/", handle(async (req, res) => {
    const rows = await pricing.listPrices();
    res.json(rows.filter(row => RESOURCE_TYPES.includes(row.resource_type) &&
        CLOUD_CLASSES.includes(row.cloud_class) && row.unit_price != null &&
        Number.isFinite(Number(row.unit_price)) && Number(row.unit_price) >= 0
    ).map(row => ({
        resource_type: row.resource_type,
        cloud_class: row.cloud_class,
        unit_price: Number(row.unit_price)
    })));
}, "Could not load public pricing."));

router.post("/calculate", handle(async (req, res) => {
    if (!req.is("application/json")) throw bad("A JSON body is required.");
    const { cloud_class, cpu_cores, ram_gb, storage_gb, gpu_units = 0 } = req.body;
    res.json(await pricing.calculatePrice({ cloud_class, cpu_cores, ram_gb, storage_gb, gpu_units }));
}, "Could not calculate resource price."));

module.exports = router;

const { MAX_QUANTITY, HOURS_PER_MONTH } = require("../../utils/constants");
const { HttpError } = require("../../utils/util");

function validQuantity(value, allowZero = true) {
    return typeof value === "number" && Number.isFinite(value) &&
        (allowZero ? value >= 0 : value > 0) && value <= MAX_QUANTITY &&
        Number(value.toFixed(4)) === value;
}

const validRate = (value) => Number.isFinite(value) && value >= 0;

function validateBillingHours() {
    if (!Number.isFinite(HOURS_PER_MONTH) || HOURS_PER_MONTH <= 0)
        throw new HttpError(500, { error: "Invalid billing hours per month." });
}

module.exports = { validQuantity, validRate, validateBillingHours };

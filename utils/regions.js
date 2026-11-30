const { HttpError } = require("./util");
const regions = [
    "lebanon",
    "us-east-1",
    "us-west-2",
    "eu-west-1",
    "eu-central-1",
    "me-south-1",
    "ap-southeast-1"
];
const aliases = new Map([
    ["us-east", "us-east-1"],
    ["us-west", "us-west-2"]
]);
function regionKey(value) {
    const key = String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
    return aliases.get(key) || key;
}
function normalizeRegion(value) {
    const key = regionKey(value);
    if (typeof value !== "string" || !/^[a-z0-9][a-z0-9-]{0,49}$/.test(key))
        throw new HttpError(400, "Use a region code of up to 50 letters, digits or hyphens.");
    return key;
}
module.exports = { regions, regionKey, normalizeRegion };

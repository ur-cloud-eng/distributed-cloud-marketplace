const db = require("../dbconn");
async function regionsInUse(userId) {
    const [rows] = await db.execute(
        `SELECT h.region FROM ProviderHosts h JOIN Users u ON u.user_id=h.provider_user_id
         WHERE h.provider_user_id=? OR (h.status=\'available\' AND u.role=\'provider\' AND u.email_verified_at IS NOT NULL)
         UNION SELECT region FROM ResourceGroups WHERE customer_user_id=? AND status=\'active\'`,
        [userId,userId]
    );
    return rows.map((row) => row.region);
}
async function available(region, connection = db) {
    const [rows] = await connection.execute(
        `SELECT c.hosting_class,c.free_cpu,c.free_ram_gb,c.free_disk_gb
        FROM vw_ProviderCapacity c JOIN ProviderHosts h USING(host_id) JOIN Users u ON u.user_id=h.provider_user_id
        WHERE h.region=? AND h.status='available' AND u.role='provider' AND u.email_verified_at IS NOT NULL`,
        [region]
    );
    return rows;
}
module.exports = { regionsInUse, available };

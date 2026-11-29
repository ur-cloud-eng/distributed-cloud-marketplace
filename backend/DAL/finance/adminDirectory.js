const db = require("../dbconn");
async function customers() {
    return (
        await db.query(
            "SELECT user_id AS id,first_name,last_name,email FROM Users WHERE role='customer' AND email_verified_at IS NOT NULL ORDER BY last_name,first_name,email"
        )
    )[0];
}
async function machines() {
    return (
        await db.query(`SELECT v.vm_id,v.name,v.status,v.hosting_class,v.vcpu,v.ram_gb,v.disk_gb,v.hourly_price,
        g.name AS group_name,g.region,u.email FROM VirtualMachines v JOIN ResourceRegistry r USING(vm_id)
        JOIN ResourceGroups g ON g.group_id=r.group_id JOIN Users u ON u.user_id=g.customer_user_id
        WHERE r.status NOT IN ('cancelled','deleted') ORDER BY v.name`)
    )[0];
}
module.exports = { customers, machines };

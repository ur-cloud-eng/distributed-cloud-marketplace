const db = require("../dbconn");

// Find a user by ID
async function findById(userId) {
    const [rows] = await db.execute(
        `SELECT user_id, first_name, last_name,
                email, role, email_verified_at
         FROM Users
         WHERE user_id = ?`,
        [userId]
    );

    return rows[0] || null;
}

// Find user credentials and 2FA status
async function findForLogin(email) {
    const [rows] = await db.execute(
        `SELECT u.user_id, u.password_hash, u.role,
                u.email_verified_at, tf.enabled_at, SHA2(tf.encrypted_secret,256) AS enrollment_version
         FROM Users u
         LEFT JOIN UserTwoFactor tf ON tf.user_id = u.user_id
         WHERE u.email = ?
         LIMIT 1`,
        [email]
    );

    return rows[0] || null;
}

// Find a verified user with 2FA enabled
async function findVerifiedTwoFactorUser(userId) {
    const [rows] = await db.execute(
        `SELECT u.user_id, u.role
         FROM Users u
         JOIN UserTwoFactor tf ON tf.user_id = u.user_id
         WHERE u.user_id = ?
           AND u.email_verified_at IS NOT NULL
           AND tf.enabled_at IS NOT NULL`,
        [userId]
    );

    return rows[0] || null;
}

async function findAuthorization(userId) {
    const [rows] = await db.execute(
        `SELECT role, email_verified_at
                 FROM Users WHERE user_id = ?`,
        [userId]
    );
    return rows[0] || null;
}

async function createUser({ firstName, lastName, email, passwordHash, role }) {
    const [result] = await db.execute(
        `INSERT INTO Users (first_name, last_name, email, password_hash, role)
         VALUES (?, ?, ?, ?, ?)`,
        [firstName, lastName, email, passwordHash, role]
    );
    return result.insertId;
}

async function twoFactorStatus(userId) {
    const [rows] = await db.execute(
        `SELECT enabled_at IS NOT NULL AS enabled
         FROM UserTwoFactor WHERE user_id = ?`,
        [userId]
    );
    return { enabled: Boolean(rows[0]?.enabled) };
}

module.exports = {
    createUser,
    twoFactorStatus,
    findAuthorization,
    findById,
    findForLogin,
    findVerifiedTwoFactorUser
};

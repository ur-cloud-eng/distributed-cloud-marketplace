const { withTransaction } = require("../../DAL/dbconn");
const bcrypt = require('bcrypt');
const {createHash} = require('node:crypto');
const {HttpError} = require('../../utils/util');
const dal = require("../../DAL/auth/twoFactorDAL");
const { createTwoFactorSetup, verifyTwoFactorCode } = require("./twoFactorService");

function validateUserId(userId) {
    if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error("Invalid user ID");
}

const validCode = (code) => typeof code === "string" && /^\d{6}$/.test(code);

// Start Google Authenticator enrollment
async function startTwoFactorEnrollment(userId) {
    validateUserId(userId);

    return withTransaction(async (connection) => {
        // Lock and check the user's account
        const [users] = await dal.lockUserForEnrollment(connection, [userId]);

        if (users.length === 0) throw new Error("User not found");

        if (!users[0].email_verified_at) throw new Error("Verify your email first");

        // Check whether 2FA is already enabled
        const [existing] = await dal.lockEnrollmentStatus(connection, [userId]);

        if (existing.length && existing[0].enabled_at) throw new Error("2FA is already enabled");

        // Generate the secret and QR code
        const setup = await createTwoFactorSetup(userId, users[0].email);

        // Save encrypted secret to MySQL
        await dal.saveEnrollment(connection, [setup.encryptedSecret, userId]);

        return {
            qrCode: setup.qrCode,
            manualKey: setup.manualKey
        };
    });
}

async function confirmTwoFactorEnrollment(userId, code) {
    validateUserId(userId);

    if (!validCode(code)) {
        throw new Error("Invalid 2FA code");
    }

    return withTransaction(async (connection) => {
        // Lock the enrollment record
        const [rows] = await dal.lockEnrollmentForConfirmation(connection, [userId]);

        if (rows.length === 0) {
            throw new Error("2FA enrollment not found");
        }

        const enrollment = rows[0];

        if (enrollment.enabled_at !== null) {
            throw new Error("2FA is already enabled");
        }

        // Verify the Google Authenticator code
        const result = await verifyTwoFactorCode(
            userId,
            enrollment.encrypted_secret,
            code,
            enrollment.last_used_step
        );

        if (!result.valid) {
            throw new Error("Invalid or expired 2FA code");
        }

        // Activate 2FA and record the consumed time step
        await dal.enableEnrollment(connection, [result.timeStep, userId]);

        return {
            success: true,
            message: "Two-factor authentication enabled"
        };
    });
}

async function disableTwoFactor(userId, password, code) {
    if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72 ||
        !validCode(code)) throw new HttpError(400, 'Enter your current password and a fresh six-digit code.');
    return withTransaction(async (connection) => {
        const [[user]] = await dal.lockUserForEnrollment(connection, [userId]);
        const [[enrollment]] = await dal.lockEnrollmentForLogin(connection, [userId]);
        if (!user?.email_verified_at || !enrollment?.enabled_at ||
            !await bcrypt.compare(password,user.password_hash) ||
            !(await verifyTwoFactorCode(userId,enrollment.encrypted_secret,code,enrollment.last_used_step)).valid)
            throw new HttpError(400, 'Check your password and enter a fresh authenticator code.');
        await dal.removeEnrollment(connection,userId);
    });
}

async function verifyLoginTwoFactor(userId, code, enrollmentVersion) {
    validateUserId(userId);

    if (!validCode(code)) {
        return { valid: false };
    }

    const invalidCode = new Error("Invalid 2FA login code");
    return withTransaction(async (connection) => {
        // Lock the user's 2FA configuration
        const [rows] = await dal.lockEnrollmentForLogin(connection, [userId]);

        if (!rows.length || !rows[0].enabled_at) {
            throw invalidCode;
        }

        const twoFactor = rows[0];
        if (createHash('sha256').update(twoFactor.encrypted_secret).digest('hex') !== enrollmentVersion) {
            throw invalidCode;
        }

        // Verify Google Authenticator code
        const result = await verifyTwoFactorCode(
            userId,
            twoFactor.encrypted_secret,
            code,
            twoFactor.last_used_step
        );

        if (!result.valid) {
            throw invalidCode;
        }

        // Prevent replay of previously accepted codes
        const [update] = await dal.consumeTimeStep(connection, [
            result.timeStep,
            userId,
            result.timeStep
        ]);

        if (update.affectedRows !== 1) {
            throw invalidCode;
        }

        return { valid: true };
    }).catch((error) => {
        if (error === invalidCode) return { valid: false };
        throw error;
    });
}

module.exports = {
    disableTwoFactor,
    startTwoFactorEnrollment,
    confirmTwoFactorEnrollment,
    verifyLoginTwoFactor
};

const { pool } = require("../config/db");
const bcrypt = require("bcrypt");
const {generateAccessToken} = require("../utils/jwt");
const AppError = require("../utils/AppError");
const crypto = require("crypto");
const {
    generateRefreshToken,
    hashRefreshToken
} = require("../utils/refreshToken");

async function registerUser(userData){
    const {displayName, email, password} = userData;
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const connection = await pool.getConnection();

    let transactionStarted = false;
    try{
        await connection.beginTransaction();
        transactionStarted = true;
        const [identityResult] = await connection.execute(
            `
                INSERT INTO identities () VALUES ()
            `
        );

        const identityId = identityResult.insertId;

        const [accountResult] = await connection.execute(
            `
                INSERT INTO accounts (identity_id) VALUES (?)
            `, [identityId]
        )

        const accountId = accountResult.insertId;

        await connection.execute (
            `
                INSERT INTO profiles (identity_id, display_name) VALUES (?, ?)
            `, [identityId, displayName.trim()]
        );

        

        await connection.execute(
            `
                INSERT INTO account_providers (account_id, provider, provider_subject, password_hash)
                VALUES (?, ?, ?, ?)
            `, [accountId, "local", normalizedEmail, passwordHash]
        );

        await connection.commit();
        transactionStarted = false;
        return {
            identityId,
            accountId,
            displayName: displayName.trim(),
            email: normalizedEmail
        };
    }
    catch(error){
        if (transactionStarted){
            await connection.rollback();
        }
        
        if (error.code === "ER_DUP_ENTRY"){
            throw new AppError("An account with this email already exists", 409);
        }

        throw error;
    }
    finally{
        connection.release();
    }
};

// User Login
async function loginUser({email, password}){
    const normalizedEmail = email.trim().toLowerCase();

    const [rows] = await pool.execute(
        `
            SELECT
                a.id AS accountId,
                a.identity_id AS identityId,
                a.is_active AS isActive,
                ap.password_hash AS passwordHash
            FROM account_providers ap
            INNER JOIN accounts a ON a.id = ap.account_id
            WHERE ap.provider = ?
            AND ap.provider_subject = ?
            LIMIT 1
        `, ["local", normalizedEmail]
    );

    const user = rows[0];

    if (!user || !user.isActive){
        throw new AppError("Invalid email or password", 401);
    }

    const accountId = user.accountId
     const identityId = user.identityId
     const passwordHash = user.passwordHash

    const isPasswordValid = await bcrypt.compare(
        password,
        passwordHash
    );

     if (!isPasswordValid){
        throw new AppError("Invalid email or password", 401)
     }

     const accessToken = generateAccessToken({
        accountId,
        identityId
     });

     const refreshToken = generateRefreshToken();
     const refreshTokenHash = hashRefreshToken(refreshToken);

     const sessionFamilyId = crypto.randomUUID();

    const refreshTokenExpiry = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
    );

     

    await pool.execute(
        `
            INSERT INTO auth_sessions (
            account_id,
            refresh_token_hash,
            expires_at,
            session_family_id
            )
            VALUES (?, ?, ?, ?) 
        `, [accountId, refreshTokenHash, refreshTokenExpiry, sessionFamilyId]
    )

     return {
        accountId,
        identityId,
        accessToken,
        refreshToken
     };
}

async function refreshUser(rawRefreshToken){
    if (
        typeof rawRefreshToken !== "string" ||
        !rawRefreshToken
    ){
        throw new AppError("Invalid refresh token", 401);
    }

    const refreshTokenHash = hashRefreshToken(rawRefreshToken);

    const connection = await pool.getConnection();

    let transactionStarted = false;

    try{
        await connection.beginTransaction();
        transactionStarted = true;

        const [rows] = await connection.execute(
            `
                 SELECT
                    s.id,
                    s.account_id AS accountId,
                    s.expires_at AS expiresAt,
                    s.revoked_at AS revokedAt,
                    s.session_family_id AS sessionFamilyId,
                    a.identity_id AS identityId,
                    a.is_active AS isActive
                FROM auth_sessions s
                INNER JOIN accounts a ON a.id = s.account_id
                WHERE s.refresh_token_hash = ?
                LIMIT 1
                FOR UPDATE 
            `, [refreshTokenHash]
        );

        const session = rows[0];

        if (!session){
            throw new AppError("Invalid refresh token", 401);
        }

        if (session.revokedAt !== null){
            await connection.execute(
                `
                    UPDATE auth_sessions
                    SET revoked_at = CURRENT_TIMESTAMP
                    WHERE session_family_id = ?
                    AND revoked_at IS NULL  
                `, [session.sessionFamilyId]
            );

            await connection.commit();
            transactionStarted=false;

            throw new AppError("Refresh token reuse detected. Please login again", 401);
        }

        if (
            new Date(session.expiresAt).getTime() <= Date.now() ||
            !session.isActive 
        ){
            throw new AppError("Invalid or expired refresh token", 401);
        }


        const newRefreshToken = generateRefreshToken();
        const newRefreshTokenHash = hashRefreshToken(newRefreshToken);

        await connection.execute(
            `
                UPDATE auth_sessions
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE id = ?   
            `, [session.id]
        );

        const newRefreshTokenExpiry = new Date(
            Date.now() + (7 * 24 * 60 * 60 * 1000));

        await connection.execute(
            `
            INSERT INTO auth_sessions (
            account_id,
            refresh_token_hash,
            expires_at,
            session_family_id
            )
            VALUES (?,?,?,?) 
            `,
            [
                session.accountId,
                newRefreshTokenHash,
                newRefreshTokenExpiry,
                session.sessionFamilyId 
            ]
        );

        const newAccessToken = generateAccessToken({
            accountId: session.accountId,
            identityId: session.identityId 
        });

        await connection.commit();
        transactionStarted = false;

        return {
            accessToken: newAccessToken,
            refreshToken: newRefreshToken 
        };
    }
    catch(error){
        if (transactionStarted){
            await connection.rollback();
        }

        throw error;
    }
    finally{
        connection.release();
    }
}

async function logoutUser(rawRefreshToken){
    if(
        typeof rawRefreshToken !== "string" ||
        !rawRefreshToken
    ){
        return;
    }

    const refreshTokenHash = hashRefreshToken(rawRefreshToken);

    await pool.execute(
        `
            UPDATE auth_sessions
            SET revoked_at = CURRENT_TIMESTAMP 
            WHERE refresh_token_hash = ?
            AND revoked_at IS NULL 
        `, [refreshTokenHash]
    );
}

module.exports = {
    registerUser,
    loginUser,
    refreshUser,
    logoutUser
}
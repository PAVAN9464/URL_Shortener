const path = require("path");
const dotenv = require("dotenv");
const { createClient } = require("redis");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MAX_RECONNECT_RETRIES = 5;
const BASE_RECONNECT_DELAY_MS = 100;
const MAX_RECONNECT_DELAY_MS = 3000;
const CONNECT_TIMEOUT_MS = 5000;

let redisClient = null;
let connectPromise = null;

function isRedisEnabled() {
    const rawValue = process.env.REDIS_ENABLED;
    if (rawValue === undefined || rawValue.trim() === "") {
        return true;
    }

    return rawValue.trim().toLowerCase() !== "false";
}

function getRedisClient() {
    return redisClient;
}

function isRedisReady() {
    return Boolean(redisClient && redisClient.isReady);
}

function createRedisClient(redisUrl) {
    const client = createClient({
        url: redisUrl,
        // Fail commands immediately while disconnected instead of queuing them indefinitely.
        disableOfflineQueue: true,
        socket: {
            connectTimeout: CONNECT_TIMEOUT_MS,
            reconnectStrategy(retries) {
                if (retries >= MAX_RECONNECT_RETRIES) {
                    return new Error(
                        `Redis reconnection stopped after ${MAX_RECONNECT_RETRIES} attempts.`
                    );
                }

                const delay = BASE_RECONNECT_DELAY_MS * (2 ** retries);
                return Math.min(delay, MAX_RECONNECT_DELAY_MS);
            }
        }
    });

    client.on("connect", () => {
        console.log("Redis TCP connection established.");
    });

    client.on("ready", () => {
        console.log("Redis client is ready.");
    });

    client.on("reconnecting", () => {
        console.warn("Redis client is reconnecting...");
    });

    client.on("error", (error) => {
        console.error("Redis client error:", error.message);
    });

    client.on("end", () => {
        console.log("Redis connection closed.");
    });

    return client;
}

async function connectRedis() {
    if (!isRedisEnabled()) {
        console.log("Redis is disabled (REDIS_ENABLED=false). Continuing without Redis.");
        return null;
    }

    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
        console.warn("REDIS_URL is not set in backend/.env. Continuing without Redis.");
        return null;
    }

    if (connectPromise) {
        return connectPromise;
    }

    if (redisClient && redisClient.isReady) {
        return redisClient;
    }

    connectPromise = (async () => {
        const client = redisClient || createRedisClient(redisUrl);
        redisClient = client;

        try {
            await client.connect();
            return client;
        } catch (error) {
            console.error("Unable to connect to Redis:", error.message);
            if (client.isOpen) {
                client.destroy();
            }
            redisClient = null;
            return null;
        } finally {
            connectPromise = null;
        }
    })();

    return connectPromise;
}

async function disconnectRedis() {
    const client = redisClient;
    if (!client) {
        return;
    }

    try {
        if (client.isReady) {
            await client.close();
        } else if (client.isOpen) {
            client.destroy();
        }
    } catch (error) {
        console.error("Unable to close Redis connection cleanly:", error.message);
    } finally {
        redisClient = null;
        connectPromise = null;
    }
}

module.exports = {
    getRedisClient,
    connectRedis,
    isRedisReady,
    disconnectRedis
};

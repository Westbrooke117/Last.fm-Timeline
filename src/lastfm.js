import axios from "axios";

const API_ROOT = "https://ws.audioscrobbler.com/2.0/";
const API_KEY = import.meta.env.VITE_LASTFM_API_KEY;

// Last.fm rate-limits bursts of requests. A full year is ~200 album.getinfo
// calls, so requests go through a small shared queue instead of all at once.
const MAX_CONCURRENT = 4;
const MAX_RETRIES = 4;

// Last.fm error codes worth retrying: 8 = operation failed, 11 = service offline,
// 16 = temporary error, 29 = rate limit exceeded.
const RETRYABLE_LASTFM_ERRORS = new Set([8, 11, 16, 29]);

let active = 0;
const waiting = [];

const acquire = () => new Promise((resolve) => {
    if (active < MAX_CONCURRENT) {
        active++;
        resolve();
    } else {
        waiting.push(resolve);
    }
});

const release = () => {
    const next = waiting.shift();
    if (next) next();
    else active--;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class LastfmError extends Error {
    constructor(message, retryable) {
        super(message);
        this.retryable = retryable;
    }
}

async function request(params) {
    for (let attempt = 0; ; attempt++) {
        await acquire();
        try {
            const response = await axios.get(API_ROOT, {
                params: { ...params, api_key: API_KEY, format: "json" },
                timeout: 15000,
            });
            // Last.fm can report errors (including rate limiting) with HTTP 200.
            if (response.data?.error) {
                throw new LastfmError(
                    response.data.message || `Last.fm error ${response.data.error}`,
                    RETRYABLE_LASTFM_ERRORS.has(response.data.error)
                );
            }
            return response.data;
        } catch (error) {
            const status = error.response?.status;
            const lastfmCode = error.response?.data?.error;
            const retryable = error instanceof LastfmError
                ? error.retryable
                : !status || status === 429 || status >= 500 || RETRYABLE_LASTFM_ERRORS.has(lastfmCode);

            if (!retryable || attempt >= MAX_RETRIES) throw error;
        } finally {
            release();
        }
        // Exponential backoff with jitter so retries don't all land together.
        await sleep(500 * 2 ** attempt + Math.random() * 300);
    }
}

export const getUserInfo = (user) =>
    request({ method: "user.getinfo", user });

export const getWeeklyAlbumChart = (user, from, to) =>
    request({ method: "user.getweeklyalbumchart", user, from, to });

const pickImages = (images = []) => {
    const find = (preferredIndex) => {
        for (let i = preferredIndex; i >= 0; i--) {
            const url = images[i]?.["#text"];
            if (url && url.trim() !== "") return url;
        }
        return undefined;
    };
    return { small: find(0), large: find(3) };
};

// Successful lookups are cached so switching years/users doesn't refetch art.
// Failures are not cached, so a later load gets another chance.
const imageCache = new Map();

export function getAlbumImages(artist, album, mbid) {
    const key = `${artist}\u0000${album}\u0000${mbid || ""}`;
    if (imageCache.has(key)) return imageCache.get(key);

    const lookup = (async () => {
        if (mbid) {
            try {
                const data = await request({ method: "album.getinfo", mbid });
                const images = pickImages(data.album?.image);
                if (images.large) return images;
            } catch {
                // Fall through to the artist/album lookup below.
            }
        }
        const data = await request({ method: "album.getinfo", artist, album });
        return pickImages(data.album?.image);
    })();

    imageCache.set(key, lookup);
    lookup.catch(() => imageCache.delete(key));
    return lookup;
}

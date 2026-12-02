import {useEffect, useState} from "react";

// Last.fm serves the same artwork from two CDN hostnames. If one fails for a
// file, the other often works.
const CDN_HOSTS = ["lastfm.freetls.fastly.net", "lastfm-img.freetls.fastly.net"];
const ROUNDS = 3;
const LOAD_TIMEOUT_MS = 15000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function candidateUrls(url) {
    try {
        const parsed = new URL(url);
        if (!CDN_HOSTS.includes(parsed.hostname)) return [url];
        return [url, ...CDN_HOSTS.filter((h) => h !== parsed.hostname).map((host) => {
            const alt = new URL(url);
            alt.hostname = host;
            return alt.toString();
        })];
    } catch {
        return [url];
    }
}

export function withCacheBust(url, round) {
    if (round === 0) return url;
    return `${url}${url.includes("?") ? "&" : "?"}retry=${round}`;
}

// Resolves once the browser has fully downloaded and decoded the image, so
// rendering it afterwards cannot show a broken-image icon.
function tryLoad(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const timer = setTimeout(() => {
            img.src = "";
            reject(new Error(`Timed out loading ${src}`));
        }, LOAD_TIMEOUT_MS);
        img.onload = () => {
            clearTimeout(timer);
            // A zero-size image means the response wasn't a usable picture.
            if (img.naturalWidth === 0) reject(new Error(`Empty image ${src}`));
            else resolve(src);
        };
        img.onerror = () => {
            clearTimeout(timer);
            reject(new Error(`Failed to load ${src}`));
        };
        img.src = src;
    });
}

const cache = new Map();

// Returns a promise for a URL that is known to load, trying each CDN host and
// retrying with a cache-busting query (so a cached failure isn't reused).
// Rejects if every attempt fails.
export function loadImage(url) {
    if (cache.has(url)) return cache.get(url);

    const attempt = (async () => {
        const urls = candidateUrls(url);
        for (let round = 0; round < ROUNDS; round++) {
            if (round > 0) await sleep(1000 * round);
            for (const candidate of urls) {
                try {
                    return await tryLoad(withCacheBust(candidate, round));
                } catch {
                    // Try the next host / round.
                }
            }
        }
        throw new Error(`Could not load image ${url}`);
    })();

    cache.set(url, attempt);
    // Let a later render try again rather than remembering the failure forever.
    attempt.catch(() => cache.delete(url));
    return attempt;
}

// status: 'loading' | 'loaded' | 'failed' | 'none' (no URL given)
export function useReliableImage(url) {
    const [state, setState] = useState({ url, src: undefined, status: url ? "loading" : "none" });

    useEffect(() => {
        if (!url) {
            setState({ url, src: undefined, status: "none" });
            return;
        }
        let cancelled = false;
        setState({ url, src: undefined, status: "loading" });
        loadImage(url)
            .then((src) => { if (!cancelled) setState({ url, src, status: "loaded" }); })
            .catch(() => { if (!cancelled) setState({ url, src: undefined, status: "failed" }); });
        return () => { cancelled = true; };
    }, [url]);

    // Avoid briefly showing a previous album's state when the URL changes.
    if (state.url !== url) return { src: undefined, status: url ? "loading" : "none" };
    return state;
}

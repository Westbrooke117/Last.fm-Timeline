import * as htmlToImage from "html-to-image";
import {candidateUrls, withCacheBust} from "./imageLoader.js";
import blankImage from "./assets/blank.png";

const ROUNDS = 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
});

// Fetches an image as a data URL, trying both Last.fm CDN hosts and retrying,
// since the CDN occasionally answers 404 for artwork that does exist.
async function imageToDataUrl(url) {
    if (!url || url.startsWith('data:')) return url;
    const urls = candidateUrls(url);
    for (let round = 0; round < ROUNDS; round++) {
        if (round > 0) await sleep(500 * round);
        for (const candidate of urls) {
            try {
                const response = await fetch(withCacheBust(candidate, round), { mode: 'cors' });
                if (response.ok) return await blobToDataUrl(await response.blob());
            } catch {
                // Try the next host / round.
            }
        }
    }
    throw new Error(`Could not fetch ${url}`);
}

// html-to-image re-downloads every image once with no retry, and a single
// failure breaks the whole export. Embed the images ourselves first (with
// retries), so it has nothing left to fetch. A cover that still can't be
// fetched becomes a blank square rather than failing the export.
async function withEmbeddedImages(node, render) {
    const images = [...node.querySelectorAll('img')];
    const originals = images.map((img) => img.getAttribute('src'));
    const embedded = await Promise.all(originals.map((src) =>
        imageToDataUrl(src).catch((error) => {
            console.warn(error);
            return blankImage;
        })
    ));
    // The data URLs show the same pictures, so swapping them in briefly
    // doesn't change what's on screen.
    images.forEach((img, i) => { if (embedded[i]) img.setAttribute('src', embedded[i]); });
    try {
        await Promise.all(images.map((img) => img.decode().catch(() => {})));
        return await render();
    } finally {
        images.forEach((img, i) => { if (originals[i] != null) img.setAttribute('src', originals[i]); });
    }
}

const download = (dataUrl, filename) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.click();
};

// Returns a promise so callers can show progress; it rejects if the export fails.
const ComponentImageExport = async ({ref, component, username, year, month}) => {
    if (!ref) throw new Error('Nothing to export');

    let options;
    let filename;
    switch (component) {
        case 'album-grid':
            options = {
                style: { borderRadius: 0 },
                canvasWidth: 1200,
                canvasHeight: 1200,
            };
            filename = `${username}_${year}_${month.toString().padStart(2, '0')}`;
            break;
        case 'mini-timeline':
            options = {
                style: { width: 'fit-content', borderRadius: 0 },
                pixelRatio: 2,
            };
            filename = `${username}_${year}`;
            break;
        default:
            throw new Error(`Unknown component ${component}`);
    }
    // The app uses system fonts, so there are no web fonts to embed; skipping
    // the font scan makes the export noticeably faster.
    options.skipFonts = true;

    const dataUrl = await withEmbeddedImages(ref, () => htmlToImage.toPng(ref, options));
    download(dataUrl, filename);
};

export { ComponentImageExport }

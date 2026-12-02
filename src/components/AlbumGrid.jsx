import {useEffect, useRef, useState} from "react";
import {
    Box,
    Heading, Link,
    Text,
} from "@chakra-ui/react";
import {TableElement, LoadingCell} from "./TableElement.jsx";
import {SaveImageButton} from "./SaveImageButton.jsx";
import {getAlbumImages, getWeeklyAlbumChart} from "../lastfm.js";
import {loadImage} from "../imageLoader.js";

const AlbumGrid = ({year, month, user, storeMonthData, monthDataLoaded, storeAllMonthData, showChartModal, setChartDetails}) => {
    const [monthData, setMonthData] = useState([])
    // 'loading' | 'loaded' | 'empty' | 'error'
    const [status, setStatus] = useState('loading')
    const [reloadKey, setReloadKey] = useState(0)
    const [coversReady, setCoversReady] = useState(false)
    let months = ["January","February","March","April","May","June","July","August","September","October","November","December"]

    const formatDate = () => {
        const startOfMonth = Date.UTC(year, month-1, 1) / 1000;
        const endOfMonth = Date.UTC(year, month, 1) / 1000;

        return [startOfMonth, endOfMonth];
    };

    const [monthStart, monthEnd] = formatDate();


    useEffect(() => {
        // Ignore responses that arrive after the user/year has changed.
        let cancelled = false;
        setMonthData([])
        setStatus('loading')
        setCoversReady(false)

        getWeeklyAlbumChart(user, monthStart, monthEnd)
            .then(async (data) => {
                if (cancelled) return;
                // Store all albums for chart population
                let allResponses = [].concat(data.weeklyalbumchart?.album ?? [])
                storeAllMonthData(month-1 ,allResponses)

                // Only show top 16 albums (4x4) on the album grid. The grid is
                // shown straight away and each cover fills in as it loads.
                const topAlbums = allResponses.slice(0, 16).map((album) => ({
                    name: album.name,
                    url: album.url,
                    scrobbles: parseInt(album.playcount),
                    artist: album.artist['#text'],
                    image: { small: undefined, large: undefined },
                    imageLoading: true,
                    musicbrainzId: album.mbid
                }))
                setMonthData(topAlbums)
                setStatus(topAlbums.length ? 'loaded' : 'empty')

                const albumData = await Promise.all(topAlbums.map(async (album, albumIndex) => {
                    let image = { small: undefined, large: undefined };
                    try {
                        image = await getAlbumImages(album.artist, album.name, album.musicbrainzId);
                    } catch (error) {
                        console.warn(`Could not load artwork for ${album.name}`, error);
                    }
                    if (!cancelled) {
                        setMonthData((previous) => previous.map((item, i) =>
                            i === albumIndex ? { ...item, image, imageLoading: false } : item
                        ))
                    }
                    // Wait for the cover itself to download (shared with the cell's
                    // own load) so the progress bar only finishes once covers are ready.
                    if (image.large) await loadImage(image.large).catch(() => {});
                    return { ...album, image, imageLoading: false };
                }));
                if (cancelled) return;
                setCoversReady(true)

                storeMonthData({
                    id: month-1,
                    monthText: months[month-1].substring(0,3),
                    albums: albumData.slice(0, 5).map((item) => ({
                        name: item?.name,
                        artist: item?.artist,
                        scrobbles: item?.scrobbles,
                        url: item?.url,
                        image: item?.image?.large
                    }))
                })
                monthDataLoaded(month-1)
            })
            .catch(error => {
                if (cancelled) return;
                console.error(error);
                setStatus('error')
                // Count the month as finished so the progress bar completes.
                monthDataLoaded(month-1)
            });

        return () => { cancelled = true; };
    }, [user, year, month, reloadKey]);

    // Odd months sit on the right of the centre line, even months on the left.
    const onRight = month % 2 !== 0

    const gridRef = useRef(null)

    // Both halves share the width equally, so a month keeps the same size
    // whether it's showing loading cells or album covers.
    const spacer = <Box flex={"1 1 0"} maxW={"1200px"} />
    const divider = (
        <Box flex={"0 0 100px"} display={"flex"} justifyContent={"center"}>
            <Box w={"2px"} h={"100%"} bg={"white"} />
        </Box>
    )

    let content;
    if (status === 'empty') {
        content = <Text color={'gray.500'} textAlign={'center'} py={6}>No albums scrobbled this month</Text>
    } else if (status === 'error') {
        content = (
            <Text color={'gray.500'} textAlign={'center'} py={6}>
                Couldn&apos;t load this month.{' '}
                <Link color={'blue.200'} onClick={() => setReloadKey((key) => key + 1)}>Try again</Link>
            </Text>
        )
    } else {
        content = (
            <>
                <Box
                    ref={gridRef}
                    display={"grid"}
                    gridTemplateColumns={"repeat(4, 1fr)"}
                    borderRadius={10}
                    overflow={"hidden"}
                >
                    {status === 'loading'
                        ? Array.from({length: 16}, (_, i) => <LoadingCell key={i} />)
                        : monthData.map((album, i) => (
                            <TableElement
                                key={`${album.artist}-${album.name}-${i}`}
                                artist={album.artist}
                                imageLarge={album.image.large}
                                imageLoading={album.imageLoading}
                                name={album.name}
                                url={album.url}
                                scrobbles={album.scrobbles}
                                showChartModal={showChartModal}
                                setChartDetails={setChartDetails}
                                year={year}
                            />
                        ))}
                </Box>
                <Box
                    display={'flex'}
                    justifyContent={'center'}
                    mt={2}
                    // Reserve the space while loading so nothing moves when it appears.
                    visibility={status === 'loaded' ? 'visible' : 'hidden'}
                >
                    <SaveImageButton
                        getRef={() => gridRef.current}
                        component={'album-grid'}
                        username={user}
                        year={year}
                        month={month}
                        // Wait for every cover so the saved image isn't missing any.
                        isDisabled={!coversReady}
                    />
                </Box>
            </>
        )
    }

    return (
        <Box display={"flex"}>
            {onRight && <>{spacer}{divider}</>}
            <Box flex={"1 1 0"} minW={0} maxW={"1200px"}>
                <Heading textAlign={onRight ? 'left' : 'right'} pb={2}>
                    {months[month - 1]}
                </Heading>
                <hr style={{ paddingBottom: "15px" }} />
                {content}
            </Box>
            {!onRight && <>{divider}{spacer}</>}
        </Box>
    );
}

export { AlbumGrid }

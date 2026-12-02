import {Tooltip, Text, Box, AspectRatio} from "@chakra-ui/react";
import {useEffect, useState} from "react";
import {useReliableImage} from "../imageLoader.js";
import {PlaceholderImage} from "./PlaceholderImage.jsx";

const fillStyle = {width: '100%', height: '100%', objectFit: 'cover', display: 'block'}

// A plain, static square shown while a month or a cover is still loading.
// It keeps the grid at its final size so nothing shifts when covers arrive.
const LoadingCell = () => (
    <AspectRatio ratio={1}>
        <Box p={'1px'}>
            <Box w={'100%'} h={'100%'} bg={'whiteAlpha.50'} />
        </Box>
    </AspectRatio>
)

// The cover has already been downloaded by useReliableImage, so it's shown
// straight away. The fade is a CSS animation whose resting state is fully
// visible, so the image never depends on a load event or a finished
// transition to appear (which could leave off-screen cells blank).
const AlbumCover = ({src, alt, onError}) => (
    <img
        src={src}
        alt={alt}
        loading={'eager'}
        onError={onError}
        className={'cover-fade-in'}
        style={fillStyle}
    />
)

const TableElement = ({name, artist, scrobbles, imageLarge, imageLoading, showChartModal, setChartDetails, year}) => {
    // The artwork is downloaded (with retries and a backup CDN host) before it
    // is put on the page, so a failed request shows the placeholder tile
    // instead of a broken-image icon.
    const {src, status: imageStatus} = useReliableImage(imageLarge)
    // Still waiting on Last.fm to say which artwork this album has.
    const status = imageLoading ? 'loading' : imageStatus

    // Last-resort guard in case the verified image still fails to render.
    const [renderFailed, setRenderFailed] = useState(false)
    useEffect(() => setRenderFailed(false), [src])

    const HandleClick = () => {
        setChartDetails({
            albumName: name,
            artistName: artist,
            year: year
        })
        showChartModal()
    }

    if (status === 'loading') return <LoadingCell />

    const showPlaceholder = status === 'none' || status === 'failed' || renderFailed

    return (
        <Tooltip textAlign={'center'}  label={
            <>
                {name} - {artist}
                <br/>
                <strong>{scrobbles} {scrobbles === 1 ? "scrobble" : "scrobbles"}</strong>
            </>
        } placement={'bottom'} hasArrow={true}>
            <AspectRatio ratio={1} onClick={() => { HandleClick() }} cursor={'pointer'}>
                {
                    showPlaceholder ?
                        <Box className={'image-container'} overflow={'hidden'}>
                            <PlaceholderImage style={fillStyle}/>
                            <Text className={'overlay-text'} fontSize={'xs'} isTruncated>
                                {name}<br/><strong>{artist}</strong>
                            </Text>
                        </Box>
                        :
                        <Box>
                            <AlbumCover
                                src={src}
                                alt={`${name} - ${artist}`}
                                onError={() => setRenderFailed(true)}
                            />
                        </Box>
                }
            </AspectRatio>
        </Tooltip>
    )
}

export {TableElement, LoadingCell}

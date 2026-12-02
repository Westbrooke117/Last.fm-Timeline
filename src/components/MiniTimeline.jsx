import {HStack, VStack, Image, Tag, Tooltip, Button, StackDivider, Box, Text} from "@chakra-ui/react";
import {useEffect, useRef, useState} from "react";
import {EditIcon} from "@chakra-ui/icons";
import {SaveImageButton} from "./SaveImageButton.jsx";
import {useReliableImage} from "../imageLoader.js";
import {PlaceholderImage} from "./PlaceholderImage.jsx";

// Album art is downloaded with retries before being shown, so a failed request
// shows the placeholder tile rather than a broken-image icon.
const MiniAlbumImage = ({album}) => {
    const {src, status} = useReliableImage(album.image)
    const [renderFailed, setRenderFailed] = useState(false)
    useEffect(() => setRenderFailed(false), [src])

    if (status === 'loading') {
        return <Box w={104.667} h={104.667} borderRadius={5} bg={'whiteAlpha.50'} />
    }
    if (status === 'loaded' && !renderFailed) {
        return (
            <Box>
                <Image
                    src={src}
                    alt={`${album.name} - ${album.artist}`}
                    maxH={104.667}
                    borderRadius={5}
                    loading={'eager'}
                    className={'cover-fade-in'}
                    onError={() => setRenderFailed(true)}
                />
            </Box>
        )
    }
    return (
        <Box className={'image-container'} overflow={'hidden'} maxH={104.667} maxW={104.667} borderRadius={5}>
            <PlaceholderImage/>
            <Text className={'mini-overlay-text'} fontSize={'10px'} isTruncated>
                {album.name}<br/><strong>{album.artist}</strong>
            </Text>
        </Box>
    )
}

const MiniTimeline = ({user, year, data, setChartDetails, showChartModal, isComplete}) => {
    const miniTimelineRef = useRef(null)
    const [backgroundColor, setBackgroundColor] = useState('gray.800')
    const [customBackgroundColor, setCustomBackgroundColor] = useState(null)

    const HandleClick = (albumName, artistName) => {
        setChartDetails({
            albumName: albumName,
            artistName: artistName,
            year: year
        })
        showChartModal()
    }

    const colorPresets = [
        'gray.800',
        '#664d00',
        '#6e2a0c',
        '#691312',
        '#5d0933',
        '#291938',
        '#042d3a',
        '#12403c',
        '#475200'
    ]

    return (
        <div style={{marginTop: 50}}>
            <div style={{display:'flex', flexDirection: 'row-reverse', justifyContent:'center'}}>
                <HStack backgroundColor={backgroundColor} maxW={'fit-content'} p={2} ref={miniTimelineRef} borderRadius={10}>
                    <VStack>
                        <p> </p>
                        <Tag textAlign={'center'} color={'gray.800'} w={10} h={104.667} backgroundColor={'#ffd700'}><strong>1st</strong></Tag>
                        <Tag textAlign={'center'} color={'gray.800'} w={10} h={104.667} backgroundColor={'silver'}><strong>2nd</strong></Tag>
                        <Tag textAlign={'center'} w={10} h={104.667} backgroundColor={'#CD7F32'}><strong>3rd</strong></Tag>
                        <Tag textAlign={'center'} w={10} h={104.667}>4th</Tag>
                        <Tag textAlign={'center'} w={10} h={104.667}>5th</Tag>
                    </VStack>
                    {data.map((month) => (
                        <VStack key={month.id}>
                            <p>{month.monthText}</p>
                            {month.albums && month.albums.length > 0 ? (
                                month.albums.slice(0, 5).map((album, index) => (
                                    <Tooltip key={index} textAlign={'center'} label={
                                        album ? (
                                            <>
                                                {album.name} - {album.artist}
                                                <br />
                                                <strong>{album.scrobbles} {album.scrobbles === 1 ? "scrobble" : "scrobbles"}</strong>
                                            </>
                                        ) : "No album available"
                                    } placement={'bottom'} hasArrow={true}>
                                        <Box onClick={() => HandleClick(album.name, album.artist)} cursor={'pointer'}>
                                            {album ? (
                                                <MiniAlbumImage album={album} />
                                            ) : (
                                                <Box w={104.667} h={104.667} />
                                            )}
                                        </Box>
                                    </Tooltip>
                                )).concat(Array(Math.max(5 - month.albums.length, 0)).fill(null).map((_, index) => (
                                    <Box key={`empty-${index}`} w={104.667} h={104.667} />
                                )))
                            ) : (
                                Array(5).fill(null).map((_, index) => (
                                    <Box key={index} w={104.667} h={104.667}></Box>
                                ))
                            )}
                        </VStack>
                    ))}
                </HStack>
            </div>
            <HStack justifyContent={'center'} alignItems={'center'} mt={3}>
                <SaveImageButton
                    getRef={() => miniTimelineRef.current}
                    component={'mini-timeline'}
                    username={user}
                    year={year}
                    // Wait for the whole year so the saved image isn't missing months.
                    isDisabled={!isComplete}
                />
            </HStack>
            <HStack justifyContent={'center'} mt={4}>
                {
                    colorPresets.map((color, index) => (
                        <Button key={index} border={'1px solid #3f444e'} variant={'unstyled'} onClick={() => setBackgroundColor(color)} backgroundColor={color} borderRadius={20}></Button>
                    ))
                }
                <StackDivider/>
                <EditIcon color={'#718096'}/>
                <Box className={'colorInputWrapper'} backgroundColor={customBackgroundColor} border={'1px solid #3f444e'} w={10} h={10} borderRadius={20} cursor={'pointer'}>
                    <input className={'colorInput'} onClick={(e) => {
                        setBackgroundColor(e.target.value)
                        setCustomBackgroundColor(e.target.value)
                    }} onChange={(e) => {
                        setBackgroundColor(e.target.value)
                        setCustomBackgroundColor(e.target.value)
                    }} type={'color'}/>
                </Box>
                {/**/}
            </HStack>
        </div>
    );
};

export { MiniTimeline };
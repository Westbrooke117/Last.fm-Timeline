import {useState} from "react";
import blankImage from '../assets/blank.png';

// Last.fm's grey "no artwork" image. If even that fails to load, fall back to
// a local blank square so a broken-image icon is never shown.
const LASTFM_PLACEHOLDER = 'https://lastfm.freetls.fastly.net/i/u/300x300/32f2b94ebebb2742709006790b9209b9.png';

const PlaceholderImage = ({style}) => {
    const [failed, setFailed] = useState(false)
    return (
        <img
            src={failed ? blankImage : LASTFM_PLACEHOLDER}
            onError={() => setFailed(true)}
            alt=""
            style={style}
        />
    )
}

export {PlaceholderImage}

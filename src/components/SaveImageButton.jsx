import {Button, useToast} from "@chakra-ui/react";
import {useState} from "react";
import {ComponentImageExport} from "../ComopnentImageExport.jsx";

// "Save as Image" with a spinner while the image is being built. It's disabled
// until the export finishes, so it can't be started twice.
const SaveImageButton = ({getRef, component, username, year, month, isDisabled, ...buttonProps}) => {
    const [saving, setSaving] = useState(false)
    const toast = useToast()

    const handleClick = async () => {
        setSaving(true)
        try {
            await ComponentImageExport({ref: getRef(), component, username, year, month})
        } catch (error) {
            console.error('Image export failed', error)
            toast({
                title: "Couldn't save the image",
                description: 'Please try again in a moment.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            })
        } finally {
            setSaving(false)
        }
    }

    return (
        <Button
            variant={'ghost'}
            size={'sm'}
            fontWeight={'normal'}
            color={'gray.500'}
            isLoading={saving}
            loadingText={'Saving…'}
            isDisabled={isDisabled}
            onClick={handleClick}
            {...buttonProps}
        >
            Save as Image
        </Button>
    )
}

export {SaveImageButton}

import { Button } from "@aure/ui/button";
import { PenIcon } from 'lucide-react'
import { useState } from 'react'
import FavoriteModal from './modals/FavoriteModal'
import type { Favorite } from '../../types'

interface EditFavoriteProps {
    favorite: Favorite
}

export default function EditFavorite({ favorite }: EditFavoriteProps) {


    const [open, setOpen] = useState(false)

    function toggle() {
        setOpen(prev => !prev)
    }


    return (
        <>
            <Button
                onClick={toggle}
                size='icon-sm'
                variant='warning'
                aria-label={`Edit ${favorite.title}`}
                title="Edit favorite"
            >
                <PenIcon className='size-4' />
            </Button>

            {open && (
                <FavoriteModal
                    open={open}
                    onClose={() => setOpen(false)}
                    favorite_id={favorite.id}
                    init_value={{
                        title: favorite.title,
                        url: favorite.url,
                    }}
                />
            )}
        </>
    )
}

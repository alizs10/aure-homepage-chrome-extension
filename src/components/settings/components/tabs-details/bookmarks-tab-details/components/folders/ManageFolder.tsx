import { Button } from "@aure/ui/button";
import { FolderPenIcon } from 'lucide-react'
import { useState } from 'react'
import type { Folder } from '../../types'
import ManageFolderModal from './modals/ManageFolderModal'

interface ManageFolderProps {
    folder: Folder
}

export default function ManageFolder({ folder }: ManageFolderProps) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                size='icon-sm'
                variant='primary'
                className='opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
                title="Manage websites in this folder"
                aria-label={`Manage websites in ${folder.title}`}
            >
                <FolderPenIcon className='size-4' />
            </Button>

            {open && (
                <ManageFolderModal
                    open={open}
                    onClose={() => setOpen(false)}
                    folder={folder}
                />
            )}
        </>
    )
}
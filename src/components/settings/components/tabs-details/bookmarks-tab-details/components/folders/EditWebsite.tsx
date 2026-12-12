import { Button } from "@aure/ui/button";
import { PenIcon } from 'lucide-react'
import type { Website } from '../../types'

interface EditWebsiteProps {
    website: Website
    onEdit: (website: Website) => void
}

export default function EditWebsite({ website, onEdit }: EditWebsiteProps) {
    return (
        <Button
            type="button"
            onClick={(e) => {
                e.stopPropagation()
                onEdit(website) // 🌟 Pass the website object to the callback
            }}
            size='icon-sm'
            variant='warning'
            className='opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
            title="Edit website"
            aria-label={`Edit ${website.title}`}
        >
            <PenIcon className='size-4' />
        </Button>
    )
}
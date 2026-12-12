import { useMemo, useState } from 'react'
import { PlusIcon, SaveIcon, XIcon } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from "@aure/ui/toast"

import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { TextInput } from "@aure/ui/text-input";
import { SettingModal } from "../../../../../shared";

import Favicon from '@/components/common/Favicon'
import { useFolders } from '../hooks/useFolders'
import { websiteSchema, type WebsiteFormValues } from '../validation/website-schema'
import { normalizeUrl } from '@/lib/url'
import type { Folder, Website } from '../../../types'
import EditWebsite from '../EditWebsite'
import { OrderableList } from '../../../OrderableList'
import ExistingWebsitesPicker from '../../ExistingWebsitesPicker'

interface ManageFolderModalProps {
    open: boolean
    onClose: () => void
    folder: Folder
}

export default function ManageFolderModal({ open, onClose, folder }: ManageFolderModalProps) {
    const { addWebsiteToFolder, removeWebsiteFromFolder, updateWebsiteInFolder, sortWebsiteUp, sortWebsiteDown } = useFolders()

    const [editingWebsiteId, setEditingWebsiteId] = useState<number | null>(null)

    const websites = useMemo(() => folder.websites || [], [folder.websites])

    const editingWebsite = useMemo(() =>
        websites.find(w => w.id === editingWebsiteId),
        [websites, editingWebsiteId]
    )

    const {
        register,
        handleSubmit,
        reset,
        setFocus,
        setValue,
        formState: { errors, isValid, isSubmitting, isDirty },
    } = useForm<WebsiteFormValues>({
        resolver: zodResolver(websiteSchema),
        defaultValues: { title: '', url: '' },
        mode: 'onChange',
    })

    const handleEdit = (website: Website) => {
        setEditingWebsiteId(website.id)
        reset({ title: website.title, url: website.url })
    }

    const handleCancelEdit = () => {
        setEditingWebsiteId(null)
        reset({ title: '', url: '' })
    }

    const handleClose = () => {
        handleCancelEdit()
        onClose()
    }

    const handleSiteSelect = (site: { title: string; url: string }) => {
        setValue('title', site.title || site.url, { shouldValidate: true, shouldDirty: true });
        setValue('url', site.url, { shouldValidate: true, shouldDirty: true });
    };

    const onSubmit = async (data: WebsiteFormValues) => {
        const payload = {
            title: data.title,
            url: normalizeUrl(data.url),
        };
        if (editingWebsiteId && editingWebsite) {
            await updateWebsiteInFolder(folder.id, editingWebsiteId, payload)
            toast.success('Website updated!')
            handleCancelEdit()
        } else {
            await addWebsiteToFolder(folder.id, payload)
            toast.success('Website added to folder!')
            handleCancelEdit()
            setTimeout(() => setFocus('url'), 50);
        }
    }

    return (
        <SettingModal
            className="max-w-xl w-full"
            open={open}
            onClose={handleClose}
            title={`Manage ${folder.title}'s Folder`}
        >
                <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3 pb-3 border-b border-border">
                    <Typography variant="sm" weight="medium">
                        {editingWebsiteId ? 'Edit Website' : 'Add Website to Folder'}
                    </Typography>

                    <div className="flex flex-col gap-2">
                        <TextInput
                            {...register('url')}
                            placeholder="Website URL (e.g. localhost:3000 or https://...)"
                            className="px-3 py-1.5 text-sm"
                            error={errors.url?.message}
                        />
                        <TextInput
                            {...register('title')}
                            placeholder="Website Title..."
                            className="px-3 py-1.5 text-sm"
                            error={errors.title?.message}
                        />
                    </div>

                    {!editingWebsiteId && (
                        <ExistingWebsitesPicker
                            onSelect={handleSiteSelect}
                            excludeUrls={websites.map((w) => w.url)}
                            excludeFolderId={folder.id}
                            includeFavorites={true}
                            includeFolders={true}
                            includeRoutines={true}
                            includeTopSites={true}
                        />
                    )}

                    <div className="flex gap-2">
                        {editingWebsiteId && (
                            <Button
                                type="button"
                                onClick={handleCancelEdit}
                                variant="ghost"
                                size="sm"
                                leftIcon={<XIcon className="size-4" />}
                            >
                                Cancel
                            </Button>
                        )}
                        <Button
                            type="submit"
                            disabled={!isDirty || !isValid || isSubmitting}
                            variant="primary-active"
                            size="sm"
                            className="flex-1"
                            leftIcon={editingWebsiteId ? <SaveIcon className="size-4" /> : <PlusIcon className="size-4" />}
                        >
                            {editingWebsiteId ? 'Save Changes' : 'Add Website'}
                        </Button>
                    </div>
                </form>

                <div className="flex flex-col gap-2 pt-2">
                    <Typography variant="xs" weight='medium' className="text-muted-foreground">
                        Websites ({websites.length})
                    </Typography>

                    <OrderableList
                        items={websites}
                        onSortUp={(id) => sortWebsiteUp(folder.id, id)}
                        onSortDown={(id) => sortWebsiteDown(folder.id, id)}
                        onRemove={(id) => removeWebsiteFromFolder(folder.id, id)}
                        removeToastMessage="Website removed from folder!"
                        emptyMessage="No websites yet. Add one above!"
                        renderLeft={(site, i) => (
                            <div className="flex items-center gap-x-2 min-w-0">
                                <Favicon url={site.url} className="size-4 rounded-sm shrink-0" />
                                <Typography variant="sm" weight="medium" className="shrink-0 max-w-[50%] truncate">
                                    {i + 1}. {site.title}
                                </Typography>
                                <Typography variant="xs" className="text-muted-foreground truncate min-w-0 flex-1">
                                    ({site.url})
                                </Typography>
                            </div>
                        )}
                        renderRight={(site) => (
                            <EditWebsite website={site} onEdit={handleEdit} />
                        )}
                    />
                </div>
        </SettingModal>
    )
}
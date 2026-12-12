import Favicon from '@/components/common/Favicon'
import { useFavorites } from './hooks/useFavorites'
import EditFavorite from './EditFavorite'
import { OrderableList } from '../../OrderableList'
import { Typography } from "@aure/ui/typography";

export default function FavoritesList() {
    const { data, removeItem, sortUp, sortDown } = useFavorites()

    return (
        <OrderableList
            items={data}
            onSortUp={sortUp}
            onSortDown={sortDown}
            onRemove={removeItem}
            removeToastMessage="Favorite deleted!"
            emptyMessage="Add your first favorite"
            renderLeft={(f, i) => (
                <div className="flex items-center gap-x-2 min-w-0">
                    <Favicon url={f.url} className="size-4 rounded-sm shrink-0" />
                    <Typography variant="sm" weight="medium" className="shrink-0 max-w-[50%] truncate">
                        {i + 1}. {f.title}
                    </Typography>
                    <Typography variant="xs" className="text-muted-foreground truncate min-w-0 flex-1">
                        ({f.url})
                    </Typography>
                </div>
            )}
            renderRight={(f) => <EditFavorite favorite={f} />}
        />
    )
}
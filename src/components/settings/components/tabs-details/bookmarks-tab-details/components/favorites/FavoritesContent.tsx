import AddNewFavorite from "./AddNewFavorite";
import FavoritesList from "./FavoritesList";
import { useFavorites } from "@/features/bookmarks";
import { SettingActionListSection } from "@/components/settings/components/shared";

export default function FavoritesContent() {
  const { data: favorites } = useFavorites();

  return (
    <SettingActionListSection
      title="Favorite Websites"
      count={favorites.length}
      maxCount={15}
      addAction={<AddNewFavorite />}
    >
      <FavoritesList />
    </SettingActionListSection>
  );
}

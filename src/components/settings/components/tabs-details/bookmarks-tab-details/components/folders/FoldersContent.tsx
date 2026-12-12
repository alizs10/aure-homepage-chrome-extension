import AddNewFolder from "./AddNewFolder";
import FoldersList from "./FoldersList";
import { useFolders } from "@/features/bookmarks";
import { SettingActionListSection } from "@/components/settings/components/shared";

export default function FoldersContent() {
  const { data: folders } = useFolders();

  return (
    <SettingActionListSection
      title="Folders"
      count={folders.length}
      maxCount={5}
      addAction={<AddNewFolder />}
    >
      <FoldersList />
    </SettingActionListSection>
  );
}

import TabDetails from "@/components/settings/components/TabDetails";
import Sidebar from "@/components/settings/components/Sidebar";

export default function Settings() {
  return (
    <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4 w-full max-w-6xl mx-auto mt-6 pb-6 md:mt-14 md:pb-14 overflow-hidden px-4 md:px-8 lg:px-10">
      <Sidebar />
      <TabDetails />
    </div>
  );
}

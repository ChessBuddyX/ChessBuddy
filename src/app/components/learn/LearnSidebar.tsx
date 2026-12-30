import AppSidebar from "../layout/AppSidebar";
import { topics } from "./topics";

const shortcuts = ["position-coach", "attacking-chess", "calculation", "woodpecker"];

export default function LearnSidebar() {
  return (
    <AppSidebar learnMenu={{
      href: "/learn",
      label: "Learn sections",
      hover: true,
      items: topics.filter(topic => shortcuts.includes(topic.tab)).map(({ tab, label, icon: Icon }) => ({
        tab, label, icon: <Icon size={16} aria-hidden />,
      })),
    }} />
  );
}

import ActionDialog from "@/app/components/ActionDialog";
import { Trash2 } from "lucide-react";

export default function DeleteGameDialog({ title, cancel, confirm }: {
  title: string;
  cancel: () => void;
  confirm: () => void;
}) {
  return <ActionDialog id="delete-game" icon={Trash2} danger title="Delete game?" subject={title}
    message="This will also delete its review, personal puzzles, and related statistics. This can’t be undone."
    action="Delete game" onCancel={cancel} onConfirm={confirm} />;
}

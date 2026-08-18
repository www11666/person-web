import { NoteForm } from "@/components/admin/note-form";

export const metadata = { title: "发布说说" };

export default function NewNotePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">发布说说</h1>
      <NoteForm />
    </div>
  );
}

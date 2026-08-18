import { ProjectForm } from "@/components/admin/project-form";

export const metadata = { title: "新建项目" };

export default function NewProjectPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">新建项目</h1>
      <ProjectForm />
    </div>
  );
}

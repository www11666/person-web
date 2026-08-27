import { TrackForm } from "@/components/admin/track-form";

export const metadata = { title: "添加歌曲" };

export default function NewTrackPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加歌曲</h1>
      <TrackForm />
    </div>
  );
}

import { ArcadeHubClient } from "@/components/arcade/arcade-hub-client";

export default async function ArcadePage({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string; lessonId?: string }>;
}) {
  const params = await searchParams;
  return (
    <ArcadeHubClient
      initialClassroomId={params.classroomId}
      initialLessonId={params.lessonId}
    />
  );
}

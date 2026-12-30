import { PublicProjectView } from "@/modules/public/PublicProjectView";

export default async function PublicProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <PublicProjectView projectId={projectId} />;
}

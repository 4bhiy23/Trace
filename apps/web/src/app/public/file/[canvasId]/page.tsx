import { PublicFileView } from "@/modules/public/PublicFileView";

export default async function PublicFilePage({
  params,
}: {
  params: Promise<{ canvasId: string }>;
}) {
  const { canvasId } = await params;
  return <PublicFileView canvasId={canvasId} />;
}

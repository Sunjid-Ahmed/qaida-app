import { notFound } from "next/navigation";
import { QAIDA_LESSONS } from "@/data/qaida";
import QaidaLessonClient from "@/components/QaidaLessonClient";

export function generateStaticParams() {
  return QAIDA_LESSONS.map((l) => ({ lesson: l.id }));
}
export default async function QaidaLessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: id } = await params;
  const idx = QAIDA_LESSONS.findIndex((l) => l.id === id);
  if (idx < 0) notFound();
  return <QaidaLessonClient lesson={QAIDA_LESSONS[idx]} nextId={QAIDA_LESSONS[idx + 1]?.id ?? null} />;
}

import Reader from "@/components/Reader";
export default async function SurahPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = Number(id);
  return <Reader mode="surah" id={n} title={`সূরা ${n}`} />;
}

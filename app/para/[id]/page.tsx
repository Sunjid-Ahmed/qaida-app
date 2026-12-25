import Reader from "@/components/Reader";
export default async function ParaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = Number(id);
  return <Reader mode="para" id={n} title={`পারা ${n}`} />;
}

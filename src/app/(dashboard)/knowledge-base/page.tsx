import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import type { KnowledgeEntry } from "@/lib/types";
import { KnowledgeManager } from "./knowledge-manager";

export const metadata = { title: "Knowledge Base" };

export default async function KnowledgePage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const { data } = await supabase.from("knowledge_base").select("*").eq("salon_id", ctx.salon.id).order("category").order("sort_order").order("title");
  return (
    <>
      <PageHeader title="Knowledge Base" description="Everything your AI receptionist knows about the salon. Answers come only from here, your settings and your live service menu." />
      <ReadOnlyNotice canManage={ctx.canManage} />
      <KnowledgeManager entries={(data ?? []) as KnowledgeEntry[]} canManage={ctx.canManage} />
    </>
  );
}

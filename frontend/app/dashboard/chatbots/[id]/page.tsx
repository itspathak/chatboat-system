import { ChatbotDetail } from '@/components/dashboard/chatbot-detail';

export default async function ChatbotDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatbotDetail chatbotId={id} />;
}

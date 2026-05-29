import type { ChatMessage as ChatMessageData } from "@/lib/types";

interface ChatMessageProps {
  message: ChatMessageData;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-3xl rounded-lg px-4 py-3 text-sm leading-6 ${
          isUser ? "bg-brand text-white" : "bg-slate-50 text-brand"
        }`}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        {!isUser && message.citations && message.citations.length > 0 ? (
          <div className="mt-4 space-y-3">
            {message.citations.map((citation, index) => (
              <figure key={`${message.id}-${index}`} className="border-l-4 border-accent pl-4">
                <blockquote className="italic text-slate-700">"{citation.quote}"</blockquote>
                <figcaption className="mt-2 text-xs font-medium text-slate-500">
                  {citation.pageNumber ? `Approx. page ${citation.pageNumber}` : "Source: document"}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

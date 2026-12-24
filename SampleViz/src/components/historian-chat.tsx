import { useEffect, useRef, useState } from "react";
import { FaInfoCircle, FaPaperPlane, FaRobot, FaUser } from "react-icons/fa";
import { useChat, type UIMessage } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { SavedVizPayload } from "../types/song";

const transport = new DefaultChatTransport({ api: "/api/chat" });

export function HistorianChat({ payload }: { payload: SavedVizPayload }) {
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const [input, setInput] = useState('');

    const { messages, sendMessage, error, status } = useChat({
        transport,
        messages: [
            {
                id: 'welcome',
                role: 'assistant',
                parts: [{
                    type: 'text',
                    text: `Hi! I'm your Music Historian. I've loaded the family tree of **${payload.original.songTitle}** by **${payload.original.artistName}**.

I can explain:
- How each song uses the one it was built on.
- How a sound traveled from one generation to the next.
- The history and trivia behind these connections.

Ask me anything about the samples!`
                }],
            },
        ],
    });

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!input.trim()) return;
        // Sent with each question, so the historian knows about songs added since the graph was opened.
        sendMessage({ text: input }, { body: { songData: payload } });
        setInput('');
    };

    const isLoading = status === 'streaming' || status === 'submitted';
    // The reply starts as an empty message, so wait for its first words before hiding the indicator.
    const hasText = (message?: UIMessage) => Boolean(message?.parts?.some((part) => part.type === 'text' && part.text.trim()));
    const lastMessage = messages[messages.length - 1];
    const isThinking = isLoading && !(lastMessage?.role === 'assistant' && hasText(lastMessage));

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [messages, isThinking]);

    return (
        <div className="w-full lg:w-[400px] xl:w-[440px] flex-1 lg:flex-none flex flex-col bg-slate-950/50 backdrop-blur-sm overflow-hidden min-h-0 border-t lg:border-t-0 border-slate-800">
            {/* Chat Messages */}
            <div
                ref={chatContainerRef}
                className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-800 text-xs min-h-0"
            >
                {messages.filter(hasText).map((message: UIMessage) => {
                    const isAssistant = message.role === 'assistant';
                    return (
                        <div
                            key={message.id}
                            className={`flex gap-2.5 max-w-[85%] sm:max-w-[90%] ${isAssistant ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
                        >
                            <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] shrink-0 ${isAssistant ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                                }`}>
                                {isAssistant ? <FaRobot /> : <FaUser />}
                            </div>
                            <div className={`rounded-2xl px-3.5 py-2.5 leading-relaxed overflow-hidden ${isAssistant
                                ? 'bg-slate-900/90 border border-slate-800 text-slate-200'
                                : 'bg-cyan-500 text-slate-950 font-medium'
                                }`}>
                                {message.parts?.map((part, i) => {
                                    if (part.type === 'text') {
                                        return (
                                            <div
                                                key={i}
                                                className="prose prose-invert prose-sm max-w-none
                   prose-p:my-2 prose-ul:my-2 prose-ul:pl-4 prose-li:my-0.5
                   prose-strong:text-cyan-300 prose-headings:text-slate-100
                   prose-a:text-cyan-400"
                                            >
                                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                    {part.text}
                                                </ReactMarkdown>
                                            </div>
                                        );
                                    }
                                    return null;
                                })}
                            </div>
                        </div>
                    );
                })}

                <div role="status">
                    {isThinking && (
                        <div className="flex gap-2.5 mr-auto">
                            <div aria-hidden="true" className="h-7 w-7 rounded-full flex items-center justify-center text-[10px] shrink-0 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                <FaRobot />
                            </div>
                            <div className="rounded-2xl px-3.5 py-2.5 bg-slate-900/90 border border-slate-800 text-slate-300">
                                <span className="animate-pulse motion-reduce:animate-none">Thinking…</span>
                            </div>
                        </div>
                    )}
                </div>

                {error && (
                    <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 p-3">
                        <FaInfoCircle className="shrink-0" />
                        <span>Failed to generate: {error.message || "Quota exceeded or network issue."}</span>
                    </div>
                )}
            </div>

            {/* Chat Input form */}
            <form
                onSubmit={handleSubmit}
                className="border-t border-slate-800/80 p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 bg-slate-950/80 shrink-0 flex items-center gap-2"
            >
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask the Music Historian about these samples..."
                    aria-label="Ask the Music Historian"
                    className="flex-1 min-w-0 rounded-full border border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
                    disabled={isLoading}
                    required
                />
                <button
                    type="submit"
                    aria-label="Send"
                    disabled={isLoading || !input.trim()}
                    className="rounded-full bg-cyan-500 p-2 text-slate-950 hover:bg-cyan-400 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                    <FaPaperPlane className="text-[10px]" />
                </button>
            </form>
        </div>
    );
}

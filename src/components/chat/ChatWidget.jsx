import { useEffect, useRef, useState } from "react";
import { Bot, Send, X } from "lucide-react";
import IconButton from "../ui/IconButton.jsx";
import { askConcierge } from "../../services/concierge.js";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";
import { track } from "../../lib/track.js";

const ERROR_MESSAGE = "I'm having trouble connecting.";
const EXIT_MS = 160;

/**
 * Bottom-sheet AI concierge, opened from the chat button beside the bottom nav.
 * Can answer menu questions and add/remove items from the tray (via sanitised actions applied by the parent).
 */
export default function ChatWidget({ open, onClose, byId, cartLines, onApplyActions }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [closing, setClosing] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setClosing(false);
    else setClosing(true);
  }

  useBodyScrollLock(open);
  useEscapeKey(open, onClose);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => setClosing(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async () => {
    const text = input.trim();
    if (!text || typing) return;

    const history = messages;
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setTyping(true);
    track("chat_message");

    try {
      const reply = await askConcierge({
        byId,
        cartLines,
        history,
        userText: text,
      });
      onApplyActions(reply.actions);
      setMessages((prev) => [...prev, { role: "model", text: reply.message }]);
    } catch (error) {
      console.error("Concierge error:", error);
      setMessages((prev) => [...prev, { role: "model", text: ERROR_MESSAGE }]);
    } finally {
      setTyping(false);
    }
  };

  if (!open && !closing) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center ${open ? "animate-fade-in" : "animate-fade-out"}`}>
      <div className="absolute inset-0 bg-leaf-950/50 backdrop-blur-sm" onClick={onClose} />

      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Jay's AI concierge"
        className={`relative flex h-[min(34rem,84svh)] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl ${open ? "animate-slide-up" : "animate-slide-down"}`}
      >
        <header className="flex items-center justify-between border-b border-cream-300 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sun-200 text-sun-800">
              <Bot size={20} />
            </div>
            <div className="leading-tight">
              <h3 className="font-display font-extrabold">Jay&apos;s AI</h3>
              <span className="text-xs font-bold uppercase tracking-wider text-leaf-600">● Online</span>
            </div>
          </div>
          <IconButton variant="soft" onClick={onClose} aria-label="Close chat">
            <X size={16} />
          </IconButton>
        </header>

        <div role="log" aria-live="polite" className="scrollbar-hide flex flex-1 flex-col gap-3 overflow-y-auto bg-cream-100 p-4">
          {messages.length === 0 && (
            <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4 text-sm text-ink-600 shadow-sm">
              👋 Hi there! I can help you find dishes, build your order, or check your tray. Try saying:
              <br />
              <br />
              <span className="font-bold text-leaf-800">&quot;Add two jollof&quot;</span>, <span className="font-bold text-leaf-800">&quot;Remove one jollof&quot;</span> or <span className="font-bold text-leaf-800">&quot;What&apos;s in my tray?&quot;</span>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[82%] rounded-2xl p-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "rounded-br-sm bg-leaf-700 text-white"
                    : "rounded-tl-sm border border-cream-300 bg-cream-50 text-ink-800 shadow-sm"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {typing && <div className="ml-2 text-xs italic text-ink-500">Typing…</div>}
          <div ref={endRef} />
        </div>

        <div className="flex gap-2 border-t border-cream-300 bg-cream-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Ask something…"
            aria-label="Message the concierge"
            // 16px prevents iOS Safari from zooming the page when the field is focused.
            className="flex-1 rounded-full bg-cream-200 px-4 py-3 text-base outline-none focus:ring-2 focus:ring-sun-400"
          />
          <IconButton
            variant="primary"
            size="xl"
            onClick={send}
            disabled={!input.trim() || typing}
            aria-label="Send message"
            className="shadow-md"
          >
            <Send size={18} />
          </IconButton>
        </div>
      </aside>
    </div>
  );
}

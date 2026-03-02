import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import "katex/contrib/mhchem";
import { segmentMessage } from "../lib/smilesRegex";
import { SmilesBlock } from "./SmilesBlock";
import "./MessageContent.css";

/** Markdown components so lists/paragraphs don't break chat layout. */
const mdComponents = {
  p: ({ children }) => <span className="message-content-p">{children}</span>,
  strong: ({ children }) => <strong className="message-content-strong">{children}</strong>,
  ul: ({ children }) => <ul className="message-content-list">{children}</ul>,
  ol: ({ children }) => <ol className="message-content-list message-content-list--ordered">{children}</ol>,
  li: ({ children }) => <li className="message-content-list-item">{children}</li>,
  code: ({ className, children }) => {
    const isBlock = className?.includes("language-");
    return isBlock ? (
      <pre className="message-content-pre"><code>{children}</code></pre>
    ) : (
      <code className="message-content-inline-code">{children}</code>
    );
  },
};

/**
 * Renders chat message content.
 * - Assistant/tutor: displayMode 'plain' | 'markdown' | 'markdown-latex' (plain default).
 * - User: Markdown plus inline 2D structure for SMILES-like segments.
 * onView3D(smiles) optional: show "View 3D" on each structure (e.g. for assistant messages).
 */
export function MessageContent({ content, role, onView3D, displayMode }) {
  const safeContent = content != null && typeof content === "string" ? content : "";
  if (safeContent === "") return null;

  if (role === "assistant") {
    const mode = displayMode || "plain";
    if (mode === "markdown-latex") {
      return (
        <div className="message-content-inner">
          <div className="message-content-markdown message-content-markdown--latex">
            <ReactMarkdown
              components={mdComponents}
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {safeContent}
            </ReactMarkdown>
          </div>
        </div>
      );
    }
    if (mode === "markdown") {
      return (
        <div className="message-content-inner">
          <div className="message-content-markdown">
            <ReactMarkdown components={mdComponents}>
              {safeContent}
            </ReactMarkdown>
          </div>
        </div>
      );
    }
    return (
      <div className="message-content-inner message-content-inner--plain">
        <div className="message-content-plain">{safeContent}</div>
      </div>
    );
  }

  const segments = segmentMessage(safeContent);
  return (
    <div className="message-content-inner">
      {segments.map((seg, i) => {
        const val = typeof seg.value === "string" ? seg.value : String(seg.value ?? "");
        return seg.type === "text" ? (
          <div key={i} className="message-content-markdown">
            <ReactMarkdown components={mdComponents}>
              {val}
            </ReactMarkdown>
          </div>
        ) : (
          <SmilesBlock
            key={i}
            smiles={val}
            className="message-content-smiles"
            onView3D={onView3D}
          />
        );
      })}
    </div>
  );
}

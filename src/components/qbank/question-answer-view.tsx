import { Fragment, type ReactNode } from "react";
import { ArrowRight, BookOpen } from "lucide-react";

import { parseAnswerBlocks } from "@/lib/question-answer";

type Props = {
  answer: string;
  title: string;
  emptyLabel: string;
};

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const LINK_PATTERN = /^\[([^\]]+)\]\(([^)\s]+)\)$/;
const SAFE_LINK_PATTERN = /^(?:https?:\/\/|mailto:)/i;

/** 行内简单排版：**加粗**、`行内代码`、[文本](链接)，其余原样输出。 */
function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_PATTERN);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = LINK_PATTERN.exec(part);
    if (link && SAFE_LINK_PATTERN.test(link[2])) {
      return (
        <a
          key={index}
          href={link[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
        >
          {link[1]}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

/**
 * 答案的图示化展示：Markdown 标题渲染为分层小节标题，编号步骤画成时间线，
 * `A → B → C` 画成流程图，项目符号画成要点列表，表格、引用与 ``` 代码块分别排版。
 */
export function QuestionAnswerView({ answer, title, emptyLabel }: Props) {
  const blocks = parseAnswerBlocks(answer);
  const headingLevels = blocks.filter((block) => block.type === "heading").map((block) => block.level);
  const shallowestHeading = headingLevels.length ? Math.min(...headingLevels) : 0;

  return (
    <div>
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary">
        <BookOpen className="size-3.5" />
        {title}
      </p>
      {blocks.length ? (
        <div className="space-y-3">
          {blocks.map((block, index) => {
            if (block.type === "heading") {
              const depth = block.level - shallowestHeading;
              if (depth <= 0) {
                return (
                  <h3
                    key={index}
                    className="flex items-center gap-2 border-b border-primary/15 pb-1.5 text-sm font-semibold leading-relaxed text-foreground first:pt-0.5"
                  >
                    <span aria-hidden className="h-3.5 w-1 shrink-0 rounded-full bg-primary" />
                    <span className="min-w-0 break-words">{renderInline(block.text)}</span>
                  </h3>
                );
              }
              if (depth === 1) {
                return (
                  <h4
                    key={index}
                    className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary-soft/40 px-3 py-1.5 text-[13px] font-semibold leading-relaxed text-foreground"
                  >
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
                    <span className="min-w-0 break-words">{renderInline(block.text)}</span>
                  </h4>
                );
              }
              return (
                <h5
                  key={index}
                  className="flex items-center gap-1.5 text-[13px] font-semibold leading-relaxed text-foreground/90"
                >
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary/60" />
                  <span className="min-w-0 break-words">{renderInline(block.text)}</span>
                </h5>
              );
            }
            if (block.type === "paragraph") {
              return (
                <p key={index} className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {renderInline(block.text)}
                </p>
              );
            }
            if (block.type === "quote") {
              return (
                <blockquote
                  key={index}
                  className="whitespace-pre-wrap rounded-r-lg border-l-2 border-primary/50 bg-primary-soft/30 px-3 py-2 text-sm leading-relaxed text-foreground/85"
                >
                  {renderInline(block.text)}
                </blockquote>
              );
            }
            if (block.type === "table") {
              return (
                <div key={index} className="overflow-x-auto rounded-lg border border-line">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-surface-low text-foreground/80">
                      <tr>
                        {block.header.map((cell, cellIndex) => (
                          <th key={cellIndex} className="border-b border-line px-3 py-2 font-semibold">
                            {renderInline(cell)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="border-b border-line/60 last:border-b-0 odd:bg-surface even:bg-surface-low/30">
                          {block.header.map((_, cellIndex) => (
                            <td key={cellIndex} className="px-3 py-1.5 align-top leading-relaxed text-foreground/90">
                              {renderInline(row[cellIndex] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            if (block.type === "flow") {
              return (
                <div key={index} className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                  {block.items.map((step, stepIndex) => (
                    <Fragment key={stepIndex}>
                      {stepIndex > 0 ? (
                        <ArrowRight className="size-3.5 shrink-0 text-primary/70" aria-hidden />
                      ) : null}
                      <span className="rounded-lg border border-primary/25 bg-surface px-2.5 py-1 text-xs font-medium text-foreground shadow-xs">
                        {renderInline(step)}
                      </span>
                    </Fragment>
                  ))}
                </div>
              );
            }
            if (block.type === "steps") {
              return (
                <ol key={index} className="space-y-0">
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex} className="relative flex gap-2.5 pb-3 last:pb-0">
                      {itemIndex < block.items.length - 1 ? (
                        <span aria-hidden className="absolute bottom-0 left-[9px] top-5 w-px bg-primary/25" />
                      ) : null}
                      <span className="z-[1] flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                        {itemIndex + 1}
                      </span>
                      <span className="pt-0.5 text-sm leading-relaxed text-foreground/90">{renderInline(item)}</span>
                    </li>
                  ))}
                </ol>
              );
            }
            if (block.type === "bullets") {
              return (
                <ul key={index} className="space-y-1.5">
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex} className="flex gap-2 text-sm leading-relaxed text-foreground/90">
                      <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary/70" />
                      <span className="min-w-0 break-words">{renderInline(item)}</span>
                    </li>
                  ))}
                </ul>
              );
            }
            return (
              <pre
                key={index}
                className="overflow-x-auto rounded-lg border border-line bg-surface-low px-3 py-2 font-mono text-xs leading-relaxed text-foreground/90"
              >
                <code>{block.text}</code>
              </pre>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}

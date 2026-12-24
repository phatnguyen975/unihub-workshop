import { useEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import {
  Bold,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Undo2,
} from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";

export interface BrochureSummaryEditorProps {
  markdown: string;
  readOnly?: boolean;
  borderless?: boolean;
  onChange?: (markdown: string) => void;
}

const TOOLBAR_BTN =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-transparent text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-brand/30 aria-pressed:bg-brand/10 aria-pressed:text-brand";

function normalizeMarkdown(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/^[ \t]*&nbsp;[ \t]*$/gm, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function BrochureSummaryEditor({
  markdown,
  readOnly = false,
  borderless = false,
  onChange,
}: BrochureSummaryEditorProps) {
  const { t } = useLocale();
  const normalized = normalizeMarkdown(markdown);
  const lastEmittedRef = useRef<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit.configure({ trailingNode: false }), Markdown],
    content: normalized,
    contentType: "markdown",
    editable: !readOnly,
    editorProps: {
      attributes: {
        ...(readOnly
          ? { role: "region", "aria-label": t("brochureSectionTitle") }
          : {
              role: "textbox",
              "aria-multiline": "true",
              "aria-label": t("brochureSectionTitle"),
            }),
        class: [
          "max-w-none text-sm leading-relaxed text-ink focus:outline-none [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-bold [&_h2]:mb-1 [&_h2]:mt-2.5 [&_h2]:text-sm [&_h2]:font-bold [&_h3]:mb-1 [&_h3]:mt-2 [&_h3]:text-sm [&_h3]:font-semibold [&_li>p]:my-0 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:font-semibold [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
          borderless ? "" : "min-h-[88px] px-4 py-3",
          readOnly ? "[&_p:empty]:hidden [&_p:has(>br:only-child)]:hidden" : "",
        ]
          .filter(Boolean)
          .join(" "),
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (readOnly || !onChange) return;
      const next = normalizeMarkdown(instance.getMarkdown());
      lastEmittedRef.current = next;
      onChange(next);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor) return;
    if (lastEmittedRef.current === normalized) {
      return;
    }
    const current = normalizeMarkdown(editor.getMarkdown());
    if (normalized !== current) {
      lastEmittedRef.current = normalized;
      editor.commands.setContent(normalized, {
        contentType: "markdown",
        emitUpdate: false,
      });
    }
  }, [editor, normalized]);

  if (!editor) return null;

  return (
    <div
      className={
        borderless
          ? ""
          : "overflow-hidden rounded-xl border border-line bg-surface"
      }
    >
      {!readOnly && (
        <div
          className="flex flex-wrap items-center gap-1 border-b border-line bg-canvas/60 px-2 py-1.5"
          role="toolbar"
          aria-label={t("brochureSectionTitle")}
        >
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarHeading")}
            aria-pressed={editor.isActive("heading", { level: 2 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarBold")}
            aria-pressed={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarItalic")}
            aria-pressed={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic size={16} aria-hidden="true" />
          </button>
          <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarBulletList")}
            aria-pressed={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarOrderedList")}
            aria-pressed={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={16} aria-hidden="true" />
          </button>
          <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarUndo")}
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={TOOLBAR_BTN}
            aria-label={t("brochureToolbarRedo")}
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

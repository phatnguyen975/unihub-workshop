import { useEffect } from "react";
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

export function BrochureSummaryEditor({
  markdown,
  readOnly = false,
  borderless = false,
  onChange,
}: BrochureSummaryEditorProps) {
  const { t } = useLocale();

  const editor = useEditor({
    extensions: [StarterKit, Markdown],
    content: markdown,
    contentType: "markdown",
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: borderless
          ? "prose prose-sm max-w-none text-sm leading-relaxed text-ink focus:outline-none [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:mt-2.5 [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:font-semibold"
          : "prose prose-sm max-w-none min-h-[140px] px-4 py-3 text-sm leading-relaxed text-ink focus:outline-none [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:mt-2.5 [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:font-semibold",
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (readOnly || !onChange) return;
      onChange(instance.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getMarkdown();
    if (markdown !== current) {
      editor.commands.setContent(markdown, {
        contentType: "markdown",
        emitUpdate: false,
      });
    }
  }, [editor, markdown]);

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

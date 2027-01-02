import { useEffect, useMemo, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import DOMPurify from 'dompurify';
import clsx from 'clsx';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Monitor,
  Quote,
  Redo2,
  RemoveFormatting,
  Smartphone,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react';
import { tw } from './crmUi';

/* -------------------------------------------------------------------------- */
/* Safe HTML sanitization helper                                               */
/* -------------------------------------------------------------------------- */

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html || '', {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel', 'style'],
  });
}

export function SanitizedHtml({ html, className }: { html: string; className?: string }) {
  const clean = useMemo(() => sanitizeHtml(html), [html]);
  return <div className={clsx('crm-prose text-[13.5px] leading-[1.68] text-crm-ink', className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}

/* -------------------------------------------------------------------------- */
/* Sandboxed email / HTML template preview with Desktop / Mobile toggle        */
/* -------------------------------------------------------------------------- */

export function HtmlTemplatePreview({
  html,
  title = 'Template preview',
  defaultViewport = 'desktop',
}: {
  html: string;
  title?: string;
  defaultViewport?: 'desktop' | 'mobile';
}) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>(defaultViewport);
  const srcDoc = useMemo(() => {
    const clean = sanitizeHtml(html);
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;font-family:Inter,system-ui,sans-serif;color:#13251c;line-height:1.55;word-wrap:break-word;}img{max-width:100%;height:auto;}table{max-width:100%;border-collapse:collapse;}a{color:#143f2a;}</style></head><body>${clean}</body></html>`;
  }, [html]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-crm-muted">Rendered preview (sandboxed)</span>
        <div className="inline-flex rounded-full border border-crm-line-strong bg-crm-tint p-0.5" role="group" aria-label="Preview viewport">
          <button
            type="button"
            className={clsx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition', viewport === 'desktop' ? 'bg-crm-forest text-white' : 'text-crm-ink-soft hover:text-crm-forest-deep')}
            onClick={() => setViewport('desktop')}
          >
            <Monitor size={13} aria-hidden="true" /> Desktop
          </button>
          <button
            type="button"
            className={clsx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition', viewport === 'mobile' ? 'bg-crm-forest text-white' : 'text-crm-ink-soft hover:text-crm-forest-deep')}
            onClick={() => setViewport('mobile')}
          >
            <Smartphone size={13} aria-hidden="true" /> Mobile
          </button>
        </div>
      </div>

      <div className="flex justify-center rounded-xl border border-crm-line bg-crm-bg p-3">
        <iframe
          title={title}
          sandbox=""
          srcDoc={srcDoc}
          className={clsx(
            'h-[360px] rounded-lg border border-crm-line-strong bg-white transition-[width] duration-200',
            viewport === 'mobile' ? 'w-[375px] max-w-full' : 'w-full',
          )}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* TipTap v3 Rich Text Editor with HTML source mode toggle                     */
/* -------------------------------------------------------------------------- */

type CrmRichEditorProps = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
};

export default function CrmRichEditor({
  value,
  onChange,
  placeholder = 'Write formatted content…',
  minHeight = 220,
  disabled = false,
}: CrmRichEditorProps) {
  const [sourceMode, setSourceMode] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [color, setColor] = useState('#13251c');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      Image,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || '',
    editable: !disabled,
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'crm-editor-content focus:outline-none',
        'data-placeholder': placeholder,
        style: `min-height:${minHeight}px`,
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor || sourceMode) return;
    const current = editor.getHTML();
    if (value !== current && (value || current !== '<p></p>')) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor, sourceMode]);

  const setLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Enter link URL (https://… or mailto:…)', prev || 'https://');
    if (url === null) return;
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (!/^(https?:|mailto:|tel:|\/)/i.test(trimmed)) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
  };

  const insertImage = () => {
    if (!editor) return;
    const url = window.prompt('Enter image URL (https://…)', 'https://');
    if (!url) return;
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    editor.chain().focus().setImage({ src: trimmed }).run();
  };

  const toolBtn = (active = false) => clsx(
    'grid h-7 w-7 flex-none place-items-center rounded-md border text-crm-ink-soft transition disabled:opacity-40',
    active
      ? 'border-crm-forest bg-crm-forest-soft text-crm-forest-deep'
      : 'border-transparent bg-transparent hover:border-crm-line-strong hover:bg-crm-surface hover:text-crm-forest-deep',
  );

  return (
    <div className="overflow-hidden rounded-[10px] border border-crm-line-strong bg-white focus-within:border-crm-forest focus-within:shadow-[0_0_0_3px_rgba(20,63,42,0.1)]">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-crm-line bg-crm-tint px-2 py-1.5">
        {!sourceMode && !previewMode && editor && (
          <>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().undo().run()} disabled={disabled || !editor.can().undo()} title="Undo" aria-label="Undo"><Undo2 size={14} /></button>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().redo().run()} disabled={disabled || !editor.can().redo()} title="Redo" aria-label="Redo"><Redo2 size={14} /></button>
            <span className="mx-1 h-4 w-px bg-crm-line-strong" aria-hidden="true" />
            <button type="button" className={toolBtn(editor.isActive('heading', { level: 2 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} disabled={disabled} title="Heading 2" aria-label="Heading 2"><Heading2 size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('heading', { level: 3 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} disabled={disabled} title="Heading 3" aria-label="Heading 3"><Heading3 size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('bold'))} onClick={() => editor.chain().focus().toggleBold().run()} disabled={disabled} title="Bold" aria-label="Bold"><Bold size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('italic'))} onClick={() => editor.chain().focus().toggleItalic().run()} disabled={disabled} title="Italic" aria-label="Italic"><Italic size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('underline'))} onClick={() => editor.chain().focus().toggleUnderline().run()} disabled={disabled} title="Underline" aria-label="Underline"><UnderlineIcon size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('strike'))} onClick={() => editor.chain().focus().toggleStrike().run()} disabled={disabled} title="Strikethrough" aria-label="Strikethrough"><Strikethrough size={14} /></button>
            <label className="grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-md hover:bg-crm-surface" title="Text color">
              <span className="sr-only">Text color</span>
              <input
                type="color"
                value={color}
                disabled={disabled}
                onChange={e => {
                  setColor(e.target.value);
                  editor.chain().focus().setColor(e.target.value).run();
                }}
                className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </label>
            <span className="mx-1 h-4 w-px bg-crm-line-strong" aria-hidden="true" />
            <button type="button" className={toolBtn(editor.isActive('bulletList'))} onClick={() => editor.chain().focus().toggleBulletList().run()} disabled={disabled} title="Bullet list" aria-label="Bullet list"><List size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('orderedList'))} onClick={() => editor.chain().focus().toggleOrderedList().run()} disabled={disabled} title="Numbered list" aria-label="Numbered list"><ListOrdered size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive('blockquote'))} onClick={() => editor.chain().focus().toggleBlockquote().run()} disabled={disabled} title="Quote" aria-label="Quote"><Quote size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive({ textAlign: 'left' }))} onClick={() => editor.chain().focus().setTextAlign('left').run()} disabled={disabled} title="Align left" aria-label="Align left"><AlignLeft size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive({ textAlign: 'center' }))} onClick={() => editor.chain().focus().setTextAlign('center').run()} disabled={disabled} title="Align center" aria-label="Align center"><AlignCenter size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive({ textAlign: 'right' }))} onClick={() => editor.chain().focus().setTextAlign('right').run()} disabled={disabled} title="Align right" aria-label="Align right"><AlignRight size={14} /></button>
            <button type="button" className={toolBtn(editor.isActive({ textAlign: 'justify' }))} onClick={() => editor.chain().focus().setTextAlign('justify').run()} disabled={disabled} title="Justify" aria-label="Justify"><AlignJustify size={14} /></button>
            <span className="mx-1 h-4 w-px bg-crm-line-strong" aria-hidden="true" />
            <button type="button" className={toolBtn(editor.isActive('link'))} onClick={setLink} disabled={disabled} title="Insert link" aria-label="Insert link"><LinkIcon size={14} /></button>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().unsetLink().run()} disabled={disabled || !editor.isActive('link')} title="Remove link" aria-label="Remove link"><Unlink size={14} /></button>
            <button type="button" className={toolBtn()} onClick={insertImage} disabled={disabled} title="Insert image URL" aria-label="Insert image URL"><ImageIcon size={14} /></button>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} disabled={disabled} title="Insert table" aria-label="Insert table"><TableIcon size={14} /></button>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().setHorizontalRule().run()} disabled={disabled} title="Horizontal rule" aria-label="Horizontal rule"><Minus size={14} /></button>
            <button type="button" className={toolBtn()} onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} disabled={disabled} title="Clear formatting" aria-label="Clear formatting"><RemoveFormatting size={14} /></button>
          </>
        )}

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            className={clsx(
              'inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-semibold transition',
              previewMode ? 'border-crm-forest bg-crm-forest text-white' : 'border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg',
            )}
            onClick={() => { setPreviewMode(v => !v); setSourceMode(false); }}
          >
            <Eye size={13} aria-hidden="true" /> Preview
          </button>
          <button
            type="button"
            className={clsx(
              'inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-semibold transition',
              sourceMode ? 'border-crm-forest bg-crm-forest text-white' : 'border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg',
            )}
            onClick={() => {
              if (sourceMode && editor) {
                editor.commands.setContent(value || '', { emitUpdate: false });
              }
              setSourceMode(v => !v);
              setPreviewMode(false);
            }}
          >
            <Code2 size={13} aria-hidden="true" /> HTML
          </button>
        </div>
      </div>

      {previewMode ? (
        <div className="p-3.5" style={{ minHeight }}>
          {value.trim() ? <SanitizedHtml html={value} /> : <p className={tw.mutedText}>Nothing to preview yet.</p>}
        </div>
      ) : sourceMode ? (
        <textarea
          value={value}
          disabled={disabled}
          onChange={e => onChange(e.target.value)}
          style={{ minHeight }}
          className="block w-full resize-y border-0 bg-[#fbfaf7] p-3.5 font-mono text-[12.5px] leading-[1.55] text-crm-ink focus:outline-none"
          placeholder="<p>Paste or edit HTML…</p>"
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
}

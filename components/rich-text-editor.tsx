"use client";

import Image from "@tiptap/extension-image";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "cn";
import {
  BoldIcon,
  Heading2Icon,
  Heading3Icon,
  ImagePlusIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
  Redo2Icon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LinesSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { imageTypes } from "@/lib/files";

const html = (editor: Editor) => (editor.isEmpty ? "" : editor.getHTML());

/** A small word processor: headings, emphasis, lists, quotes, links, pictures. */
export function RichTextEditor({
  value,
  onChange,
  onUpload,
  labelId,
}: {
  value: string;
  onChange: (html: string) => void;
  /** Stores a picture and returns its address, or null if that failed. */
  onUpload: (file: File) => Promise<string | null>;
  /** The id of the label that names this editor. */
  labelId: string;
}) {
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // The page title is the h1.
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image,
    ],
    content: value,
    // The editor starts in the browser, so the server's HTML always matches.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "rich-text min-h-48 px-3.5 py-3 outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
      },
    },
    onUpdate: ({ editor }) => changed.current(html(editor)),
  });

  // Follows changes made outside, such as the form being emptied after saving.
  useEffect(() => {
    if (editor && value !== html(editor)) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  return (
    <div className="overflow-hidden rounded-[0.875rem] border border-input bg-(--field-bg) transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
      {editor ? (
        <Toolbar editor={editor} onUpload={onUpload} />
      ) : (
        // The editor starts in the browser: its shape until then.
        <div className="flex gap-1.5 border-b border-input p-1.5" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="size-8" />
          ))}
        </div>
      )}
      <EditorContent editor={editor} />
      {!editor && (
        <div className="min-h-48 px-3.5 py-3">
          <LinesSkeleton lines={3} />
        </div>
      )}
    </div>
  );
}

function Toolbar({
  editor,
  onUpload,
}: {
  editor: Editor;
  onUpload: (file: File) => Promise<string | null>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // Read on each change, so the buttons show what the cursor is in.
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      h2: editor.isActive("heading", { level: 2 }),
      h3: editor.isActive("heading", { level: 3 }),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      quote: editor.isActive("blockquote"),
      link: editor.isActive("link"),
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  function editLink() {
    const current = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Link address (leave empty to remove the link)", current ?? "https://");
    if (href === null) return;
    if (href.trim() === "") chain().extendMarkRange("link").unsetLink().run();
    else chain().extendMarkRange("link").setLink({ href: href.trim() }).run();
  }

  async function addPicture(file: File) {
    setUploading(true);
    try {
      const src = await onUpload(file);
      if (src) chain().setImage({ src, alt: "" }).run();
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap gap-0.5 border-b border-input p-1.5"
    >
      <Tool label="Heading" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
        <Heading2Icon />
      </Tool>
      <Tool label="Subheading" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
        <Heading3Icon />
      </Tool>
      <Gap />
      <Tool label="Bold" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <BoldIcon />
      </Tool>
      <Tool label="Italic" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <ItalicIcon />
      </Tool>
      <Tool label="Underline" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <UnderlineIcon />
      </Tool>
      <Gap />
      <Tool label="Bulleted list" active={state.bullets} onClick={() => chain().toggleBulletList().run()}>
        <ListIcon />
      </Tool>
      <Tool label="Numbered list" active={state.numbers} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrderedIcon />
      </Tool>
      <Tool label="Quote" active={state.quote} onClick={() => chain().toggleBlockquote().run()}>
        <QuoteIcon />
      </Tool>
      <Gap />
      <Tool label="Link" active={state.link} onClick={editLink}>
        <LinkIcon />
      </Tool>
      <Tool
        label={uploading ? "Uploading picture…" : "Insert picture"}
        disabled={uploading}
        onClick={() => picker.current?.click()}
      >
        <ImagePlusIcon />
      </Tool>
      <input
        ref={picker}
        type="file"
        accept={imageTypes.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Emptied so that choosing the same file again still counts.
          e.target.value = "";
          if (file) addPicture(file);
        }}
      />
      <span className="ml-auto flex gap-0.5">
        <Tool label="Undo" disabled={!state.undo} onClick={() => chain().undo().run()}>
          <Undo2Icon />
        </Tool>
        <Tool label="Redo" disabled={!state.redo} onClick={() => chain().redo().run()}>
          <Redo2Icon />
        </Tool>
      </span>
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-full text-foreground/70 transition-colors outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40 [&_svg]:size-4",
        active && "bg-secondary text-secondary-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function Gap() {
  return <span className="mx-1 my-1.5 w-px bg-input" aria-hidden="true" />;
}

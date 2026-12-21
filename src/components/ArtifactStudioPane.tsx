"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Folder,
  FolderOpen,
  FolderUp,
  Maximize2,
  Package,
  Plus,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ArtifactFile,
  buildFileTree,
  downloadArtifactsAsZip,
  downloadSingleArtifact,
  FileTreeNode,
  inferLanguageFromPath,
  sanitizeArtifactPath,
} from "@/lib/artifacts/parser";
import { Locale } from "@/lib/i18n/translations";
import { FullscreenArtifactModal } from "./FullscreenArtifactModal";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ArtifactStudioPaneProps {
  locale: Locale;
  files: ArtifactFile[];
  selectedPath: string | null;
  onSelectPath: (path: string | null) => void;
  onUpdateFileContent: (path: string, nextContent: string) => void;
  onAddFiles: (newFiles: ArtifactFile[]) => void;
  onRemoveFile: (path: string) => void;
  onSendFileToChat: (file: ArtifactFile) => void;
  onFixRuntimeError?: (file: ArtifactFile, errorText: string) => void;
  onExtractBinaryFile: (file: File) => Promise<{ text: string; sha256Short: string } | null>;
}

const COPY: Record<
  Locale,
  {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    uploadFile: string;
    uploadFolder: string;
    downloadZip: string;
    downloadFile: string;
    codeView: string;
    previewView: string;
    askAi: string;
    copy: string;
    copied: string;
    newFile: string;
    filesCount: string;
    extracting: string;
  }
> = {
  en: {
    title: "Files & Project Studio",
    emptyTitle: "No files in studio yet",
    emptyDesc:
      "Ask AI to create files, folders, or an HTML app — or upload PDF, DOCX, CSV, code, or an entire folder from your device.",
    uploadFile: "Open file",
    uploadFolder: "Open folder",
    downloadZip: "Download .zip",
    downloadFile: "Save file",
    codeView: "Editor",
    previewView: "Live Preview",
    askAi: "Send to Chat",
    copy: "Copy",
    copied: "Copied",
    newFile: "New file",
    filesCount: "files",
    extracting: "Reading document in RAM...",
  },
  ru: {
    title: "Файлы и Project Studio",
    emptyTitle: "Файлов пока нет",
    emptyDesc:
      "Попросите ИИ создать файлы, папки или веб-страницу — либо загрузите PDF, DOCX, CSV, код или целую папку с компьютера.",
    uploadFile: "Открыть файл",
    uploadFolder: "Открыть папку",
    downloadZip: "Скачать .zip",
    downloadFile: "Скачать",
    codeView: "Редактор",
    previewView: "Превью",
    askAi: "В чат ИИ",
    copy: "Копировать",
    copied: "Скопировано",
    newFile: "Новый файл",
    filesCount: "файлов",
    extracting: "Читаем документ в RAM...",
  },
  kz: {
    title: "Файлдар және Studio",
    emptyTitle: "Әзірге файлдар жоқ",
    emptyDesc:
      "ЖИ-ден файлдар, қалталар немесе веб-бет жасауды сұраңыз — не компьютерден PDF, DOCX, CSV, код не тұтас қалта жүктеңіз.",
    uploadFile: "Файл ашу",
    uploadFolder: "Қалта ашу",
    downloadZip: ".zip жүктеу",
    downloadFile: "Жүктеу",
    codeView: "Редактор",
    previewView: "Алдын ала көру",
    askAi: "Чатқа жіберу",
    copy: "Көшіру",
    copied: "Көшірілді",
    newFile: "Жаңа файл",
    filesCount: "файл",
    extracting: "Құжат RAM-да оқылуда...",
  },
  es: {
    title: "Archivos y Studio",
    emptyTitle: "Aún no hay archivos",
    emptyDesc: "Pide a la IA que cree archivos o apps HTML, o sube PDF, DOCX, CSV, código o carpetas.",
    uploadFile: "Abrir archivo",
    uploadFolder: "Abrir carpeta",
    downloadZip: "Descargar .zip",
    downloadFile: "Guardar",
    codeView: "Editor",
    previewView: "Vista previa",
    askAi: "Enviar al chat",
    copy: "Copiar",
    copied: "Copiado",
    newFile: "Nuevo archivo",
    filesCount: "archivos",
    extracting: "Leyendo documento en RAM...",
  },
  zh: {
    title: "文件与项目工作室",
    emptyTitle: "工作室暂无文件",
    emptyDesc: "让 AI 生成文件、文件夹或网页应用，或从设备上传 PDF、DOCX、CSV、代码或整个文件夹。",
    uploadFile: "打开文件",
    uploadFolder: "打开文件夹",
    downloadZip: "下载 .zip",
    downloadFile: "保存文件",
    codeView: "编辑器",
    previewView: "实时预览",
    askAi: "发到对话",
    copy: "复制",
    copied: "已复制",
    newFile: "新建文件",
    filesCount: "个文件",
    extracting: "正在内存中读取文档...",
  },
  de: {
    title: "Dateien & Studio",
    emptyTitle: "Noch keine Dateien im Studio",
    emptyDesc: "Lass die KI Dateien oder HTML-Apps erstellen oder lade PDF, DOCX, CSV, Code oder Ordner hoch.",
    uploadFile: "Datei öffnen",
    uploadFolder: "Ordner öffnen",
    downloadZip: ".zip laden",
    downloadFile: "Speichern",
    codeView: "Editor",
    previewView: "Vorschau",
    askAi: "An Chat senden",
    copy: "Kopieren",
    copied: "Kopiert",
    newFile: "Neue Datei",
    filesCount: "Dateien",
    extracting: "Dokument wird im RAM gelesen...",
  },
  fr: {
    title: "Fichiers & Studio",
    emptyTitle: "Aucun fichier dans le studio",
    emptyDesc: "Demandez à l'IA de créer des fichiers ou apps HTML, ou importez PDF, DOCX, CSV, code ou dossiers.",
    uploadFile: "Ouvrir fichier",
    uploadFolder: "Ouvrir dossier",
    downloadZip: "Télécharger .zip",
    downloadFile: "Enregistrer",
    codeView: "Éditeur",
    previewView: "Aperçu",
    askAi: "Envoyer au chat",
    copy: "Copier",
    copied: "Copié",
    newFile: "Nouveau fichier",
    filesCount: "fichiers",
    extracting: "Lecture du document en RAM...",
  },
  tr: {
    title: "Dosyalar ve Stüdyo",
    emptyTitle: "Henüz dosya yok",
    emptyDesc: "YZ'den dosya, klasör veya HTML uygulaması oluşturmasını isteyin ya da cihazınızdan dosya yükleyin.",
    uploadFile: "Dosya aç",
    uploadFolder: "Klasör aç",
    downloadZip: ".zip indir",
    downloadFile: "Kaydet",
    codeView: "Düzenleyici",
    previewView: "Canlı Önizleme",
    askAi: "Sohbete gönder",
    copy: "Kopyala",
    copied: "Kopyalandı",
    newFile: "Yeni dosya",
    filesCount: "dosya",
    extracting: "Belge RAM'de okunuyor...",
  },
};

function parseCsvRows(csv: string): string[][] {
  return csv
    .trim()
    .split(/\r?\n/)
    .slice(0, 40)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "")));
}

export function ArtifactStudioPane({
  locale,
  files,
  selectedPath,
  onSelectPath,
  onUpdateFileContent,
  onAddFiles,
  onRemoveFile,
  onSendFileToChat,
  onFixRuntimeError,
  onExtractBinaryFile,
}: ArtifactStudioPaneProps) {
  const c = COPY[locale];
  const [viewMode, setViewMode] = useState<"code" | "preview">("code");
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Listen for runtime JS errors reported by our HTML sandboxed preview
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data === "object" && e.data.__zpayPreviewError) {
        setPreviewError(String(e.data.__zpayPreviewError).slice(0, 260));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const tree = useMemo(() => buildFileTree(files), [files]);
  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) || files[0] || null,
    [files, selectedPath]
  );

  const canPreview =
    activeFile &&
    ["html", "svg", "markdown", "word", "csv", "json"].includes(activeFile.language.toLowerCase());

  // Automatically open HTML/SVG/Image artifacts in live playable preview mode!
  useEffect(() => {
    setPreviewError(null);
    if (activeFile && ["html", "svg", "image"].includes(activeFile.language)) {
      setViewMode("preview");
    }
  }, [activeFile?.path, activeFile?.language, activeFile?.content]);

  const handleUploadList = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusyMsg(c.extracting);
    const added: ArtifactFile[] = [];

    try {
      const items = Array.from(fileList).slice(0, 25);
      for (const file of items) {
        const rawRel =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        const safePath = sanitizeArtifactPath(rawRel);
        if (!safePath) continue;
        const ext = safePath.split(".").pop()?.toLowerCase() || "";

        if (ext === "pdf" || ext === "docx") {
          const extracted = await onExtractBinaryFile(file);
          if (extracted) {
            added.push({
              path: safePath,
              content: extracted.text,
              language: "text",
              source: "user",
            });
          }
        } else if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.readAsDataURL(file);
          });
          added.push({
            path: safePath,
            content: dataUrl,
            language: "image",
            source: "user",
          });
        } else {
          const text = (await file.text()).slice(0, 60000);
          added.push({
            path: safePath,
            content: text,
            language: inferLanguageFromPath(safePath),
            source: "user",
          });
        }
      }
      if (added.length > 0) {
        onAddFiles(added);
        onSelectPath(added[0].path);
      }
    } finally {
      setBusyMsg(null);
    }
  };

  const handleCreateBlankFile = () => {
    const baseName = `notes/untitled-${files.length + 1}.md`;
    const newFile: ArtifactFile = {
      path: baseName,
      content: `# Untitled Note\n\nStart writing or ask ZPayAI to generate files here.\n`,
      language: "markdown",
      source: "user",
    };
    onAddFiles([newFile]);
    onSelectPath(newFile.path);
  };

  const renderTreeNodes = (nodes: FileTreeNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      if (node.type === "folder") {
        const isOpen = expandedFolders[node.path] !== false;
        return (
          <div key={node.path}>
            <button
              onClick={() =>
                setExpandedFolders((prev) => ({ ...prev, [node.path]: !isOpen }))
              }
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="flex w-full items-center gap-1.5 rounded-lg py-1 pr-2 text-left text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              {isOpen ? (
                <ChevronDown className="h-3 w-3 shrink-0" />
              ) : (
                <ChevronRight className="h-3 w-3 shrink-0" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && renderTreeNodes(node.children, depth + 1)}
          </div>
        );
      }

      const active = activeFile?.path === node.path;
      return (
        <div
          key={node.path}
          style={{ paddingLeft: `${18 + depth * 12}px` }}
          onClick={() => {
            onSelectPath(node.path);
            if (node.file && ["html", "svg", "image"].includes(node.file.language)) {
              setViewMode("preview");
            }
          }}
          className={`group flex cursor-pointer items-center justify-between gap-1 rounded-lg py-1 pr-1.5 text-[12px] transition ${
            active
              ? "bg-[var(--bg-pill-active)] font-semibold text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/60 hover:text-[var(--text-primary)]"
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <FileCode2
              className={`h-3.5 w-3.5 shrink-0 ${
                active ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"
              }`}
            />
            <span className="truncate">{node.name}</span>
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFile(node.path);
            }}
            aria-label="Remove file"
            className="shrink-0 opacity-0 transition group-hover:opacity-100 hover:text-red-500"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      );
    });

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Hidden File & Folder Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.md,.json,.csv,.tsv,.html,.css,.js,.jsx,.ts,.tsx,.py,.rs,.sol,.sql,.yaml,.yml,.png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          void handleUploadList(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={(e) => {
          void handleUploadList(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-main)] px-2.5 py-2 sm:gap-2 sm:px-3.5 sm:py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] sm:text-[11.5px]"
          >
            <Upload className="h-3 w-3 text-[var(--accent-gold)]" />
            {c.uploadFile}
          </button>
          <button
            onClick={() => folderInputRef.current?.click()}
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] sm:inline-flex"
          >
            <FolderUp className="h-3 w-3 text-[var(--accent-gold)]" />
            {c.uploadFolder}
          </button>
          <button
            onClick={handleCreateBlankFile}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:text-[11.5px]"
          >
            <Plus className="h-3 w-3" />
            {c.newFile}
          </button>
        </div>

        {files.length > 0 && (
          <button
            onClick={() => void downloadArtifactsAsZip(files)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)] sm:px-3 sm:text-[11.5px]"
          >
            <Package className="h-3.5 w-3.5" />
            <span>.zip ({files.length})</span>
          </button>
        )}
      </div>

      {busyMsg && (
        <div className="border-b border-[var(--border-main)] bg-[var(--accent-gold-soft)]/60 px-3.5 py-1.5 text-[11.5px] font-medium text-[var(--text-primary)]">
          {busyMsg}
        </div>
      )}

      {files.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{c.emptyTitle}</h3>
          <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {c.emptyDesc}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--btn-primary-bg)] px-4 py-2 text-[12px] font-semibold text-[var(--btn-primary-fg)]"
            >
              <Upload className="h-3.5 w-3.5" />
              {c.uploadFile}
            </button>
            <button
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2 text-[12px] font-medium text-[var(--text-primary)]"
            >
              <FolderUp className="h-3.5 w-3.5" />
              {c.uploadFolder}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Collapsible Compact File Tree */}
          <div className="max-h-[110px] shrink-0 overflow-y-auto border-b border-[var(--border-main)] bg-[var(--bg-subtle)]/35 px-2.5 py-1.5 sm:max-h-[175px] sm:py-2">
            <div className="mb-1 flex items-center justify-between px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <span>{c.title}</span>
              <span>
                {files.length} {c.filesCount}
              </span>
            </div>
            {renderTreeNodes(tree)}
          </div>

          {/* Active File Editor / Live Preview */}
          {activeFile && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] px-3.5 py-2">
                <span className="min-w-0 truncate font-mono text-[11.5px] font-medium text-[var(--text-primary)]">
                  {activeFile.path}
                </span>

                <div className="flex flex-wrap items-center gap-1">
                  {(canPreview || activeFile.language === "image") && (
                    <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[10.5px]">
                      <button
                        onClick={() => setViewMode("code")}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                          viewMode === "code"
                            ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        <Code2 className="h-3 w-3" />
                        {c.codeView}
                      </button>
                      <button
                        onClick={() => setViewMode("preview")}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                          viewMode === "preview"
                            ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        {c.previewView}
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => onSendFileToChat(activeFile)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <Send className="h-3 w-3 text-[var(--accent-gold)]" />
                    {c.askAi}
                  </button>

                  <button
                    onClick={() => {
                      void navigator.clipboard.writeText(activeFile.content);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    }}
                    title={c.copy}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    onClick={() => setFullscreenOpen(true)}
                    title={
                      locale === "ru"
                        ? "Открыть на весь экран"
                        : locale === "kz"
                          ? "Толық экранда ашу"
                          : "Open fullscreen"
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                    <span className="hidden xl:inline">
                      {locale === "ru" ? "Полный экран" : locale === "kz" ? "Толық экран" : "Fullscreen"}
                    </span>
                  </button>

                  <button
                    onClick={() => downloadSingleArtifact(activeFile)}
                    title={c.downloadFile}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {activeFile.language === "image" ? (
                  <div className="flex h-full items-center justify-center rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3">
                    <img
                      src={activeFile.content}
                      alt={activeFile.path}
                      className="max-h-full max-w-full rounded-xl object-contain"
                    />
                  </div>
                ) : viewMode === "preview" && activeFile.language === "html" ? (
                  <div className="flex h-full flex-col gap-2">
                    {previewError && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-700 dark:text-amber-300">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate font-mono">{previewError}</span>
                        </span>
                        {onFixRuntimeError && (
                          <button
                            onClick={() => onFixRuntimeError(activeFile, previewError)}
                            className="shrink-0 rounded-full bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)]"
                          >
                            {locale === "ru"
                              ? "Исправить через ИИ"
                              : locale === "kz"
                                ? "ЖИ арқылы түзету"
                                : "Fix with AI"}
                          </button>
                        )}
                      </div>
                    )}
                    <iframe
                      title={activeFile.path}
                      srcDoc={`<script>window.addEventListener('error',function(e){try{parent.postMessage({__zpayPreviewError:(e.message||'Runtime error')+' (line '+e.lineno+')'},'*');}catch(_){}});</script>${activeFile.content}`}
                      sandbox="allow-scripts"
                      className="min-h-[440px] w-full flex-1 rounded-2xl border border-[var(--border-main)] bg-white"
                    />
                  </div>
                ) : viewMode === "preview" && activeFile.language === "svg" ? (
                  <div className="flex h-full items-center justify-center rounded-2xl border border-[var(--border-main)] bg-white p-4">
                    <iframe
                      title={activeFile.path}
                      srcDoc={`<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh">${activeFile.content}</body></html>`}
                      sandbox=""
                      className="h-80 w-full border-0"
                    />
                  </div>
                ) : viewMode === "preview" &&
                  (activeFile.language === "markdown" || activeFile.language === "word") ? (
                  <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
                    <MarkdownRenderer content={activeFile.content} />
                  </div>
                ) : viewMode === "preview" && activeFile.language === "csv" ? (
                  <div className="overflow-x-auto rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-2">
                    <table className="w-full text-left text-[11.5px]">
                      <tbody>
                        {parseCsvRows(activeFile.content).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? "border-b border-[var(--border-strong)] font-semibold"
                                : "border-b border-[var(--border-main)]/50"
                            }
                          >
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1.5">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <textarea
                    value={activeFile.content}
                    onChange={(e) => onUpdateFileContent(activeFile.path, e.target.value)}
                    spellCheck={false}
                    className="h-full min-h-[380px] w-full resize-none rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <FullscreenArtifactModal
        file={fullscreenOpen ? activeFile : null}
        locale={locale}
        onUpdateContent={onUpdateFileContent}
        onFixRuntimeError={onFixRuntimeError}
        onClose={() => setFullscreenOpen(false)}
      />
    </div>
  );
}

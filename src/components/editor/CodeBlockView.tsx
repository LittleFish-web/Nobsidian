import { useState } from 'react';
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Check, Code2, Copy } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';

const LANGUAGES = [
  { value: '', label: 'Auto' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'sql', label: 'SQL' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C / C++' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'yaml', label: 'YAML' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'plaintext', label: 'Plain Text' },
];

export function CodeBlockView({ node, updateAttributes }: NodeViewProps) {
  const { t } = useTranslation();
  const language = String(node.attrs.language || '');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(node.textContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <NodeViewWrapper className="my-4 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs select-none"
      >
        <div className="flex items-center gap-2">
          <Code2 className="h-3.5 w-3.5 text-sky-500" />
          <select
            value={language}
            onChange={(e) => updateAttributes({ language: e.target.value || null })}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value || 'auto'} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="text-emerald-500">{t('common.copied')}</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>{t('common.copy')}</span>
            </>
          )}
        </button>
      </div>

      <pre className="!m-0 !rounded-none !border-0 bg-transparent p-3.5 font-mono text-[13px] leading-relaxed overflow-x-auto">
        <NodeViewContent as="code" />
      </pre>
    </NodeViewWrapper>
  );
}

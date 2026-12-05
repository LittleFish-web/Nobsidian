import { mergeAttributes, Node, ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionOptions } from '@tiptap/suggestion';
import { PluginKey } from '@tiptap/pm/state';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import {
  WikilinkList,
  type WikilinkListHandle,
  type WikilinkSuggestionItem,
} from './WikilinkList';

const WIKILINK_PLUGIN_KEY = new PluginKey('wikilinkSuggestion');

function positionPopup(el: HTMLElement, clientRect: (() => DOMRect | null) | null | undefined) {
  const rect = clientRect?.();
  if (!rect) return;
  const maxLeft = Math.max(8, window.innerWidth - 300);
  const left = Math.min(rect.left, maxLeft);
  const spaceBelow = window.innerHeight - rect.bottom;
  const top =
    spaceBelow >= 240 ? rect.bottom + 6 : Math.max(8, rect.top - 250);
  el.style.position = 'fixed';
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.zIndex = '60';
}

export const WikilinkNode = Node.create({
  name: 'wikilink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      target: {
        default: '',
      },
      label: {
        default: '',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-wikilink]',
        getAttrs: (dom) => {
          const el = dom as HTMLElement;
          return {
            target: el.getAttribute('data-target') || '',
            label: el.getAttribute('data-label') || el.textContent || '',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const label = (HTMLAttributes.label || HTMLAttributes.target || 'Catatan') as string;
    return [
      'span',
      mergeAttributes(
        {
          'data-wikilink': 'true',
          'data-target': HTMLAttributes.target,
          'data-label': label,
          class: 'wikilink-chip',
        },
        HTMLAttributes,
      ),
      `[[${label}]]`,
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      const target = String(node.attrs.target || '');
      const label = String(node.attrs.label || target || 'Catatan');

      dom.className = 'wikilink-chip';
      dom.setAttribute('data-wikilink', 'true');
      dom.setAttribute('data-target', target);
      dom.setAttribute('title', `Klik untuk membuka "${target}" (Ctrl+Klik untuk Split View)`);
      dom.textContent = `[[${label}]]`;

      dom.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const openInOpposite = e.ctrlKey || e.metaKey;
        void (async () => {
          const vaultStore = useVaultStore.getState();
          const workspaceStore = useWorkspaceStore.getState();
          const path = await vaultStore.ensureWikilinkNote(target || label);
          if (openInOpposite) {
            workspaceStore.openInOppositePane(path, 'note');
          } else {
            workspaceStore.openFile(path, 'note');
          }
        })();
      });

      return { dom };
    };
  },

  addProseMirrorPlugins() {
    const suggestionConfig: Partial<SuggestionOptions<WikilinkSuggestionItem>> = {
      pluginKey: WIKILINK_PLUGIN_KEY,
      editor: this.editor,
      char: '[[',
      allowSpaces: true,
      items: ({ query }: { query: string }) => {
        const q = query.trim().toLowerCase();
        const notes = useVaultStore.getState().notes;

        const matches: WikilinkSuggestionItem[] = notes
          .map((n) => {
            const stem = stripKnownExtension(n.name);
            return {
              target: stem,
              label: stem,
              path: n.path,
            };
          })
          .filter(
            (item) =>
              !q ||
              item.label.toLowerCase().includes(q) ||
              (item.path && item.path.toLowerCase().includes(q)),
          )
          .slice(0, 12);

        const exactExists = matches.some(
          (m) => m.label.toLowerCase() === q,
        );
        if (q && !exactExists) {
          matches.push({
            target: query.trim(),
            label: query.trim(),
            isCreate: true,
          });
        }
        return matches;
      },
      command: ({ editor, range, props }) => {
        const item = props as WikilinkSuggestionItem;
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            {
              type: 'wikilink',
              attrs: {
                target: item.target,
                label: item.label,
              },
            },
            { type: 'text', text: ' ' },
          ])
          .run();
      },
      render: () => {
        let component: ReactRenderer<WikilinkListHandle> | null = null;
        let wrapper: HTMLDivElement | null = null;

        return {
          onStart: (props) => {
            component = new ReactRenderer(WikilinkList, {
              props,
              editor: props.editor,
            });
            wrapper = document.createElement('div');
            wrapper.appendChild(component.element);
            document.body.appendChild(wrapper);
            positionPopup(wrapper, props.clientRect);
          },
          onUpdate: (props) => {
            component?.updateProps(props);
            if (wrapper) {
              positionPopup(wrapper, props.clientRect);
            }
          },
          onKeyDown: (props) => {
            if (props.event.key === 'Escape') {
              wrapper?.remove();
              wrapper = null;
              component?.destroy();
              component = null;
              return true;
            }
            return component?.ref?.onKeyDown(props.event) ?? false;
          },
          onExit: () => {
            wrapper?.remove();
            wrapper = null;
            component?.destroy();
            component = null;
          },
        };
      },
    };

    return [Suggestion(suggestionConfig as SuggestionOptions<WikilinkSuggestionItem>)];
  },
});

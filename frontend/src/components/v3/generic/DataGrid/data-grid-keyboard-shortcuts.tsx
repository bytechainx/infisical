import * as React from "react";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@app/components/v3/generic/Button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@app/components/v3/generic/Dialog";
import { Input } from "@app/components/v3/generic/Input";
import { Kbd, KbdGroup } from "@app/components/v3/generic/Kbd";
import { Separator } from "@app/components/v3/generic/Separator";

const SHORTCUT_KEY = "/";

interface ShortcutGroup {
  title: string;
  shortcuts: Array<{
    keys: string[];
    description: string;
  }>;
}

interface DataGridKeyboardShortcutsProps {
  enableSearch?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-use-before-define
export const DataGridKeyboardShortcuts = React.memo(DataGridKeyboardShortcutsImpl, (prev, next) => {
  return prev.enableSearch === next.enableSearch;
});

function DataGridKeyboardShortcutsImpl({ enableSearch = false }: DataGridKeyboardShortcutsProps) {
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const isMac =
    typeof navigator !== "undefined" ? /Mac|iPhone|iPad|iPod/.test(navigator.userAgent) : false;

  const modKey = isMac ? "⌘" : "Ctrl";

  const onOpenChange = React.useCallback((isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setInput("");
    }
  }, []);

  const onOpenAutoFocus = React.useCallback((event: Event) => {
    event.preventDefault();
    inputRef.current?.focus();
  }, []);

  const onInputChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setInput(event.target.value);
  }, []);

  const shortcutGroups: ShortcutGroup[] = React.useMemo(
    () => [
      {
        title: "导航",
        shortcuts: [
          {
            keys: ["↑", "↓", "←", "→"],
            description: "在单元格之间导航"
          },
          {
            keys: ["Tab"],
            description: "移至下一个单元格"
          },
          {
            keys: ["Shift", "Tab"],
            description: "移至上一个单元格"
          },
          {
            keys: ["Home"],
            description: "移至第一列"
          },
          {
            keys: ["End"],
            description: "移至最后一列"
          },
          {
            keys: [modKey, "Home"],
            description: "移至第一个单元格"
          },
          {
            keys: [modKey, "End"],
            description: "移至最后一个单元格"
          },
          {
            keys: ["PgUp"],
            description: "向上翻一页"
          },
          {
            keys: ["PgDn"],
            description: "向下翻一页"
          }
        ]
      },
      {
        title: "选择",
        shortcuts: [
          {
            keys: ["Shift", "↑↓←→"],
            description: "扩展选择"
          },
          {
            keys: [modKey, "A"],
            description: "全选单元格"
          },
          {
            keys: [modKey, "Click"],
            description: "切换单元格选择"
          },
          {
            keys: ["Shift", "Click"],
            description: "选择范围"
          },
          {
            keys: ["Esc"],
            description: "清除选择"
          }
        ]
      },
      {
        title: "正在编辑",
        shortcuts: [
          {
            keys: ["Enter"],
            description: "开始编辑单元格"
          },
          {
            keys: ["Double Click"],
            description: "开始编辑单元格"
          },
          {
            keys: ["Delete"],
            description: "清除所选单元格"
          },
          {
            keys: ["Backspace"],
            description: "清除所选单元格"
          }
        ]
      },
      ...(enableSearch
        ? [
            {
              title: "搜索",
              shortcuts: [
                {
                  keys: [modKey, "F"],
                  description: "打开搜索"
                },
                {
                  keys: ["Enter"],
                  description: "下一个匹配项"
                },
                {
                  keys: ["Shift", "Enter"],
                  description: "上一个匹配项"
                },
                {
                  keys: ["Esc"],
                  description: "关闭搜索"
                }
              ]
            }
          ]
        : []),
      {
        title: "排序",
        shortcuts: [
          {
            keys: [modKey, "Shift", "S"],
            description: "切换排序菜单"
          },
          {
            keys: ["Backspace"],
            description: "移除排序（聚焦时）"
          },
          {
            keys: ["Delete"],
            description: "移除排序（聚焦时）"
          }
        ]
      },
      {
        title: "常规",
        shortcuts: [
          {
            keys: [modKey, "/"],
            description: "显示键盘快捷键"
          }
        ]
      }
    ],
    [modKey, enableSearch]
  );

  const filteredGroups = React.useMemo(() => {
    if (!input.trim()) return shortcutGroups;

    const query = input.toLowerCase();
    return shortcutGroups
      .map((group) => ({
        ...group,
        shortcuts: group.shortcuts.filter(
          (shortcut) =>
            shortcut.description.toLowerCase().includes(query) ||
            shortcut.keys.some((key) => key.toLowerCase().includes(query))
        )
      }))
      .filter((group) => group.shortcuts.length > 0);
  }, [shortcutGroups, input]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key === SHORTCUT_KEY) {
        event.preventDefault();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl px-0"
        onOpenAutoFocus={onOpenAutoFocus}
        showCloseButton={false}
      >
        <DialogClose className="absolute top-6 right-6" asChild>
          <Button variant="ghost" size="xs" className="size-6">
            <XIcon />
          </Button>
        </DialogClose>
        <DialogHeader className="px-6">
          <DialogTitle>键盘快捷键</DialogTitle>
          <DialogDescription className="sr-only">
            使用这些键盘快捷键更高效地浏览和操作数据网格。
          </DialogDescription>
        </DialogHeader>
        <div className="px-6">
          <div className="relative">
            <SearchIcon className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              ref={inputRef}
              placeholder="搜索快捷方式..."
              className="h-8 pl-8"
              value={input}
              onChange={onInputChange}
            />
          </div>
        </div>
        <Separator className="mx-auto data-[orientation=horizontal]:w-[calc(100%-(--spacing(12)))]" />
        <div className="h-[40vh] overflow-y-auto px-6">
          {filteredGroups.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <SearchIcon className="pointer-events-none size-6" />
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-lg font-medium tracking-tight">未找到快捷方式</div>
                <p className="text-sm text-muted">请尝试搜索其他关键词。</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {filteredGroups.map((shortcutGroup) => (
                <div key={shortcutGroup.title} className="flex flex-col gap-2">
                  <h3 className="text-sm font-normal text-foreground">{shortcutGroup.title}</h3>
                  <div className="divide-y divide-border rounded-md border">
                    {shortcutGroup.shortcuts.map((shortcut, index) => (
                      // eslint-disable-next-line @typescript-eslint/no-use-before-define
                      <ShortcutCard
                        // eslint-disable-next-line react/no-array-index-key
                        key={index}
                        keys={shortcut.keys}
                        description={shortcut.description}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ShortcutCard({ keys, description }: ShortcutGroup["shortcuts"][number]) {
  return (
    <div className="flex items-center gap-4 px-3 py-2">
      <span className="flex-1 text-sm">{description}</span>
      <KbdGroup className="shrink-0">
        {keys.map((key, index) => (
          <React.Fragment key={key}>
            {index > 0 && <span className="text-xs text-muted">+</span>}
            <Kbd>{key}</Kbd>
          </React.Fragment>
        ))}
      </KbdGroup>
    </div>
  );
}

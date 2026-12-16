import { SquareTerminalIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import {
  getSkillEntryName,
  SKILL_ENTRY_FILE,
  TSkillFileChange
} from "@app/helpers/agentVaultSkills";

import { SkillFileDiff } from "./SkillFileDiff";

const STATUS_BADGE = {
  added: { label: "已添加", variant: "success" },
  modified: { label: "已修改", variant: "warning" },
  deleted: { label: "已删除", variant: "danger" }
} as const;

const ChangeBody = ({ change }: { change: TSkillFileChange }) => {
  const isContentChanged = change.oldText !== change.newText;
  const isModeChanged =
    change.status === "modified" && change.oldMode !== undefined && change.newMode !== undefined;
  const isAddedExecutable = change.status === "added" && change.newMode === "0755";
  const hasBody = change.isBinary || isContentChanged;
  return (
    <div className="flex flex-col border-t border-border">
      {(isModeChanged || isAddedExecutable) && (
        <div
          className={twMerge(
            "flex items-center gap-2 px-3 py-2 text-xs text-label",
            hasBody && "border-b border-border"
          )}
        >
          <SquareTerminalIcon className="size-3.5 shrink-0 text-muted" />
          {change.newMode === "0755"
            ? "已标记为可执行，因此 Agent 可以将其作为脚本运行。"
            : "不再标记为可执行。"}
        </div>
      )}
      {change.isBinary && (
        <p className="px-3 py-2 text-xs text-muted">二进制文件。其内容不予显示。</p>
      )}
      {!change.isBinary && isContentChanged && change.isTooLarge && (
        <p className="px-3 py-2 text-xs text-muted">内容过大，无法显示差异</p>
      )}
      {!change.isBinary && isContentChanged && !change.isTooLarge && (
        <SkillFileDiff oldText={change.oldText ?? ""} newText={change.newText ?? ""} />
      )}
    </div>
  );
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  skillName: string;
  nextVersion: number;
  /** The latest version, when it is newer than the one editing started from. */
  newerVersion?: number | null;
  changes: TSkillFileChange[];
  isPending: boolean;
  onSave: () => void;
};

export const SaveSkillVersionSheet = ({
  isOpen,
  onOpenChange,
  skillName,
  nextVersion,
  newerVersion,
  changes,
  isPending,
  onSave
}: Props) => {
  const entryChange = changes.find((change) => change.path === SKILL_ENTRY_FILE);
  const newName = getSkillEntryName(entryChange?.newText);
  const renamedTo = newName && newName !== skillName ? newName : null;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        size="wide"
        className="flex h-full max-h-full w-full flex-col gap-y-0"
        isPending={isPending}
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle>
            保存 v{nextVersion} 共 {skillName}
          </SheetTitle>
          <SheetDescription>
            请审核更改。Agent 将在下次启动时获取新版本。
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
          {renamedTo && (
            <Alert variant="info">
              <AlertDescription>
                这将把技能名称从 {skillName} 至 {renamedTo}.
              </AlertDescription>
            </Alert>
          )}

          {newerVersion && (
            <Alert variant="warning">
              <AlertDescription>
                有新版本 (v{newerVersion}）在您编辑期间已发布。保存将使您的版本成为最新版本。
              </AlertDescription>
            </Alert>
          )}

          <Accordion type="multiple" defaultValue={changes.map((change) => change.path)}>
            {changes.map((change) => (
              <AccordionItem key={change.path} value={change.path}>
                <AccordionTrigger className="min-h-10 px-3">
                  <span className="min-w-0 flex-1 truncate text-left text-sm" title={change.path}>
                    {change.path}
                  </span>
                  {!(
                    change.status === "modified" &&
                    (change.isTooLarge || change.oldText === change.newText)
                  ) && (
                    <span className="shrink-0 text-xs tabular-nums">
                      <span className="text-success">+{change.additions}</span>{" "}
                      <span className="text-danger">-{change.deletions}</span>
                    </span>
                  )}
                  <Badge variant={STATUS_BADGE[change.status].variant}>
                    {STATUS_BADGE[change.status].label}
                  </Badge>
                </AccordionTrigger>
                <AccordionContent>
                  <ChangeBody change={change} />
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        <SheetFooter className="justify-end border-t">
          <Button variant="ghost" onClick={() => onOpenChange(false)} isDisabled={isPending}>
            返回编辑
          </Button>
          <Button variant="av" isPending={isPending} onClick={onSave}>
            {newerVersion ? "仍要保存" : "保存版本"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

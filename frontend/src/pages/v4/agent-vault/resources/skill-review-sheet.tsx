import { useMemo } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge, type BadgeTone } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import { Separator } from "@infisical/cipher/ui/separator";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Meta } from "@infisical/cipher/ui/text";
import { SquareTerminalIcon } from "lucide-react";

import {
  buildDiffRows,
  getSkillEntryName,
  SKILL_ENTRY_FILE,
  type TDiffRow,
  type TSkillFileChange
} from "@app/helpers/agentVaultSkills";

import styles from "./skills.module.css";

const STATUS: Record<TSkillFileChange["status"], { label: string; tone: BadgeTone }> = {
  added: { label: "已添加", tone: "ok" },
  modified: { label: "已修改", tone: "warn" },
  deleted: { label: "已删除", tone: "bad" }
};

const DIFF_MARK = { added: "+", removed: "-", context: " " } as const;

const keyDiffRows = (rows: TDiffRow[]) => {
  let oldLine = 0;
  let newLine = 0;
  return rows.map((row) => {
    if (row.type === "skip") {
      oldLine += row.count;
      newLine += row.count;
      return { row, key: `skip:${oldLine}:${newLine}` };
    }
    if (row.oldLine === null && row.newLine === null)
      return { row, key: `end:${oldLine}:${newLine}` };
    oldLine = row.oldLine ?? oldLine;
    newLine = row.newLine ?? newLine;
    return { row, key: `${row.type}:${oldLine}:${newLine}` };
  });
};

export const SkillFileDiff = ({ oldText, newText }: { oldText: string; newText: string }) => {
  const rows = useMemo(() => keyDiffRows(buildDiffRows(oldText, newText)), [oldText, newText]);
  if (!rows.length) return <Meta>该文件为空。</Meta>;
  return (
    <div className={styles.diff}>
      <table className={styles.diffTable}>
        <tbody>
          {rows.map(({ row, key }) =>
            row.type === "skip" ? (
              <tr key={key} className={styles.diffSkip}>
                <td colSpan={4}>
                  {row.count === 1 ? "1 行未更改" : `${row.count} 行未变更`}
                </td>
              </tr>
            ) : (
              <tr
                key={key}
                className={styles.diffRow}
                data-change={row.type === "context" ? undefined : row.type}
              >
                <td className={styles.lineNumber}>{row.oldLine ?? ""}</td>
                <td className={styles.lineNumber}>{row.newLine ?? ""}</td>
                <td className={styles.lineMark}>{DIFF_MARK[row.type]}</td>
                <td className={styles.lineText}>{row.text}</td>
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  );
};

const ModeChange = ({ change, hasBody }: { change: TSkillFileChange; hasBody: boolean }) => {
  const isModeChanged =
    change.status === "modified" && change.oldMode !== undefined && change.newMode !== undefined;
  const isAddedExecutable = change.status === "added" && change.newMode === "0755";
  if (!isModeChanged && !isAddedExecutable) return null;
  return (
    <>
      <Inline gap={8} align="center" wrap={false}>
        <Icon icon={SquareTerminalIcon} />
        <Meta mono={false}>
          {change.newMode === "0755"
            ? "已标记为可执行，因此 Agent 可以将其作为脚本运行。"
            : "不再标记为可执行。"}
        </Meta>
      </Inline>
      {hasBody && <Separator />}
    </>
  );
};

const ChangeBody = ({ change }: { change: TSkillFileChange }) => {
  const isContentChanged = change.oldText !== change.newText;
  return (
    <>
      <ModeChange change={change} hasBody={change.isBinary || isContentChanged} />
      {change.isBinary && <Meta>二进制文件。其内容不予显示。</Meta>}
      {!change.isBinary && isContentChanged && change.isTooLarge && (
        <Meta>内容过大，无法显示差异</Meta>
      )}
      {!change.isBinary && isContentChanged && !change.isTooLarge && (
        <SkillFileDiff oldText={change.oldText ?? ""} newText={change.newText ?? ""} />
      )}
    </>
  );
};

export const SaveSkillVersionSheet = ({
  open,
  onOpenChange,
  skillName,
  nextVersion,
  newerVersion,
  changes,
  pending,
  onSave
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skillName: string;
  nextVersion: number;
  newerVersion?: number | null;
  changes: TSkillFileChange[];
  pending: boolean;
  onSave: () => void;
}) => {
  const newName = getSkillEntryName(
    changes.find((change) => change.path === SKILL_ENTRY_FILE)?.newText
  );
  const renamedTo = newName && newName !== skillName ? newName : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" pending={pending}>
        <SheetHeader>
          <SheetTitle>{`保存 ${skillName} 的 v${nextVersion}`}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          {renamedTo && (
            <Alert tone="info">{`这将把技能从 ${skillName} 重命名为 ${renamedTo}。`}</Alert>
          )}
          {newerVersion && (
            <Alert tone="warn">
              {`在您编辑期间，v${newerVersion} 已发布。保存后您的版本将成为最新版本。`}
            </Alert>
          )}
          <Accordion type="multiple" defaultValue={changes.map((change) => change.path)}>
            {changes.map((change) => (
              <AccordionItem key={change.path} value={change.path}>
                <AccordionTrigger>
                  <span className={styles.changeHead}>
                    <span className={styles.changePath} title={change.path}>
                      {change.path}
                    </span>
                    {!(
                      change.status === "modified" &&
                      (change.isTooLarge || change.oldText === change.newText)
                    ) && (
                      <span className={styles.counts}>
                        <span className={styles.additions}>+{change.additions}</span>{" "}
                        <span className={styles.deletions}>-{change.deletions}</span>
                      </span>
                    )}
                    <Badge tone={STATUS[change.status].tone}>{STATUS[change.status].label}</Badge>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <ChangeBody change={change} />
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </SheetBody>
        <SheetFooter>
          <Button
            variant="outline"
            disabledReason={pending ? "Wait for the save to finish" : undefined}
            onClick={() => onOpenChange(false)}
          >
            返回编辑
          </Button>
          <Button variant="accent" loading={pending} onClick={onSave}>
            {newerVersion ? "仍要保存" : "保存版本"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

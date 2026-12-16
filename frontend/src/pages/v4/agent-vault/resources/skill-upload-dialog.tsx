import { useMemo, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { FileInput } from "@infisical/cipher/ui/file-input";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Meta } from "@infisical/cipher/ui/text";

import {
  base64ToBytes,
  carrySkillFileModes,
  decodeSkillFile,
  formatSkillBytes,
  getSkillEntryName,
  readSkillUpload,
  replaceSkillEntryFile,
  SKILL_ENTRY_FILE,
  SkillPackageError,
  sortSkillFiles
} from "@app/helpers/agentVaultSkills";
import { SkillVersionConflictError } from "@app/hooks/api/agentVault/mutations";
import type { TAgentVaultSkillFile } from "@app/hooks/api/agentVault/types";

import { failed, saved, toast } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

import styles from "./skills.module.css";

export type TSkillUpload = { files: TAgentVaultSkillFile[]; isEntryOnly: boolean };

type TUploadState =
  | { status: "empty" }
  | { status: "reading"; file: File }
  | { status: "ready"; file: File; files: TAgentVaultSkillFile[]; isEntryOnly: boolean }
  | { status: "invalid"; file: File; message: string };

type TSkillTarget = { id: string; name: string; latestVersion: number };

const planUpload = (
  upload: TUploadState,
  latestFiles: TAgentVaultSkillFile[] | undefined,
  skillName: string | undefined
) => {
  if (upload.status !== "ready")
    return { filesToPublish: [], uploadedPaths: new Set<string>(), renamedTo: null };
  let filesToPublish = upload.files;
  if (skillName && latestFiles)
    filesToPublish = sortSkillFiles(
      upload.isEntryOnly
        ? replaceSkillEntryFile(latestFiles, upload.files[0])
        : carrySkillFileModes(upload.files, latestFiles)
    );
  const entry = filesToPublish.find((file) => file.path === SKILL_ENTRY_FILE);
  const entryName = entry && getSkillEntryName(decodeSkillFile(entry));
  return {
    filesToPublish,
    uploadedPaths: new Set(upload.files.map((file) => file.path)),
    renamedTo: skillName && entryName && entryName !== skillName ? entryName : null
  };
};

const UploadNotices = ({
  conflict,
  from,
  renamedTo
}: {
  conflict?: number;
  from?: string;
  renamedTo: string | null;
}) => (
  <>
    {conflict !== undefined && (
      <Alert tone="warn">
        {`在您上传期间，v${conflict} 已发布。保存后您的版本将成为最新版本。`}
      </Alert>
    )}
    {renamedTo && (
      <Alert tone="info">{`这将把技能从 ${from} 重命名为 ${renamedTo}。`}</Alert>
    )}
  </>
);

const UploadedFiles = ({
  files,
  uploadedPaths
}: {
  files: TAgentVaultSkillFile[];
  uploadedPaths: ReadonlySet<string>;
}) => (
  <Stack gap={8}>
    <Meta>
      {files.length === 1
        ? "新版本中有 1 个文件"
        : `新版本中有 ${files.length} 个文件`}
    </Meta>
    <ul className={styles.uploadList}>
      {files.map((file) => (
        <li key={file.path} className={styles.uploadItem}>
          <Icon name="file-text" />
          <span className={styles.uploadName} title={file.path}>
            {file.path}
          </span>
          {!uploadedPaths.has(file.path) && <Badge tone="soft">已保留</Badge>}
          {file.mode === "0755" && <Badge tone="soft">可执行文件</Badge>}
          <Meta>{formatSkillBytes(base64ToBytes(file.contentBase64).length)}</Meta>
        </li>
      ))}
    </ul>
  </Stack>
);

export const SkillUploadDialog = ({
  projectId,
  skill,
  onOpenChange,
  onLoad,
  onSaved
}: {
  projectId: string;
  onOpenChange: (open: boolean) => void;
} & (
  | { skill: TSkillTarget; onSaved?: () => void; onLoad?: never }
  | { skill?: never; onSaved?: never; onLoad: (upload: TSkillUpload) => void }
)) => {
  const resources = useV4Adapter("agentVaultResources");
  const update = resources.useUpdateSkill(projectId);
  const latest = resources.useSkillVersion(projectId, skill?.id ?? "", skill?.latestVersion);
  const [upload, setUpload] = useState<TUploadState>({ status: "empty" });
  const [conflict, setConflict] = useState<number>();
  const [pending, setPending] = useState(false);
  const readId = useRef(0);

  const { filesToPublish, uploadedPaths, renamedTo } = useMemo(
    () => planUpload(upload, latest.data?.files, skill?.name),
    [upload, latest.data, skill?.name]
  );

  const close = () => {
    readId.current += 1;
    onOpenChange(false);
  };
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: upload.status !== "empty",
    onDiscard: close
  });

  const selectFile = async (file?: File) => {
    readId.current += 1;
    const { current } = readId;
    setConflict(undefined);
    if (!file) {
      setUpload({ status: "empty" });
      return;
    }
    setUpload({ status: "reading", file });
    try {
      const files = sortSkillFiles(await readSkillUpload(file));
      if (current !== readId.current) return;
      const isEntryOnly = file.name.toLowerCase().endsWith(".md");
      if (!skill) {
        onLoad({ files, isEntryOnly });
        close();
        return;
      }
      setUpload({ status: "ready", file, files, isEntryOnly });
    } catch (error) {
      if (current !== readId.current) return;
      setUpload({
        status: "invalid",
        file,
        message: error instanceof SkillPackageError ? error.message : "This file could not be read."
      });
    }
  };

  const publish = async () => {
    if (upload.status !== "ready" || !skill) return;
    setPending(true);
    try {
      const result = await update.mutateAsync({
        skillId: skill.id,
        files: filesToPublish,
        ...(conflict === undefined && latest.data && { baseVersion: latest.data.version })
      });
      if (result.unchanged)
        toast({
          tone: "neutral",
          title: `无变更。${result.skill.name} 的版本 ${result.version.version} 已包含这些文件。`
        });
      else saved(`Saved version ${result.version.version} of ${result.skill.name}`);
      onSaved?.();
      close();
    } catch (error) {
      if (error instanceof SkillVersionConflictError) setConflict(error.latestVersion);
      failed("Failed to save skill", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && requestDiscard()}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>{skill ? "上传新版本" : "上传技能"}</DialogTitle>
          </DialogHeader>
          <Stack gap={16}>
            {skill && Boolean(latest.error) && (
              <Alert tone="bad">
                <Inline gap={12} justify="between" align="center">
                  无法加载此技能的当前版本。
                  <Button
                    variant="outline"
                    icon="sync"
                    loading={latest.isFetching}
                    onClick={() => latest.refetch?.()}
                  >
                    重试
                  </Button>
                </Inline>
              </Alert>
            )}
            <Field
              label="文件"
              description={
                skill
                  ? `.zip 压缩包会替换所有文件。单个 .md 文件仅替换 ${SKILL_ENTRY_FILE}。`
                  : `技能文件夹的 .zip 压缩包会替换编辑器中的所有文件。单个 .md 文件仅替换 ${SKILL_ENTRY_FILE}。`
              }
              error={upload.status === "invalid" ? upload.message : undefined}
              wide
            >
              <FileInput
                accept=".zip,.md"
                files={upload.status === "empty" ? [] : [upload.file]}
                disabled={pending || upload.status === "reading"}
                onFiles={([file]) => selectFile(file)}
                onRemove={() => selectFile()}
              />
            </Field>
            {upload.status === "ready" && (
              <UploadNotices conflict={conflict} from={skill?.name} renamedTo={renamedTo} />
            )}
            {upload.status === "ready" && (
              <UploadedFiles files={filesToPublish} uploadedPaths={uploadedPaths} />
            )}
          </Stack>
          <DialogFooter>
            <Button
              variant="outline"
              disabledReason={pending ? "Wait for the save to finish" : undefined}
              onClick={requestDiscard}
            >
              取消
            </Button>
            {skill && (
              <Button
                variant="accent"
                loading={pending}
                disabledReason={
                  (upload.status !== "ready" && "Upload a valid skill file first") ||
                  (!latest.data && "Loading the latest version") ||
                  undefined
                }
                onClick={publish}
              >
                {conflict === undefined ? "保存版本" : "仍要保存"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

import { type Dispatch, type SetStateAction, useMemo, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Meta } from "@infisical/cipher/ui/text";
import axios from "axios";

import {
  formatSkillBytes,
  fromDraftFiles,
  getChangedSkillPaths,
  getReservedSkillNameMessage,
  getSkillFileChanges,
  getSkillHeaderError,
  getSkillHeaderText,
  isReservedSkillName,
  newDraftFile,
  parseSkillHeader,
  setSkillHeaderValue,
  SKILL_DESCRIPTION_MAX_LENGTH,
  SKILL_ENTRY_FILE,
  SKILL_NAME_MAX_LENGTH,
  SKILL_NAME_MESSAGE,
  SKILL_NAME_RE,
  sortSkillFiles,
  splitFrontmatter,
  toDraftFiles,
  type TSkillDraftFile,
  type TSkillFileChange
} from "@app/helpers/agentVaultSkills";
import { SkillVersionConflictError } from "@app/hooks/api/agentVault/mutations";
import type {
  TAgentVaultSkillDetail,
  TAgentVaultSkillFile,
  TAgentVaultSkillVersion
} from "@app/hooks/api/agentVault/types";

import { errorMessage, failed, readableFailure, saved, toast } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { DateCell } from "./shared";
import { downloadSkillVersion } from "./skill-download";
import { SkillFilesEditor } from "./skill-files-editor";
import { SaveSkillVersionSheet } from "./skill-review-sheet";
import { SkillUploadDialog, type TSkillUpload } from "./skill-upload-dialog";

import styles from "./skills.module.css";

const HEADER_KEYS = ["name", "description"] as const;
type THeaderFields = Record<(typeof HEADER_KEYS)[number], string>;

const withHeader = (text: string, values: THeaderFields) =>
  HEADER_KEYS.reduce((next, key) => setSkillHeaderValue(next, key, values[key]), text);

const toFieldText = (value: unknown) =>
  getSkillHeaderText(value)
    .replace(/\n+$/, "")
    .replace(/[ \t]*\n[ \t]*/g, " ");

const readHeaderFields = (text: string): THeaderFields | null => {
  const { frontmatter } = splitFrontmatter(text);
  const header = frontmatter === null ? null : parseSkillHeader(frontmatter);
  if (!header) return null;
  return { name: getSkillHeaderText(header.name), description: toFieldText(header.description) };
};

const getEntryText = (files: TSkillDraftFile[]) =>
  files.find((file) => file.path === SKILL_ENTRY_FILE)?.text ?? "";

const setEntryText = (files: TSkillDraftFile[], text: string) =>
  files.map((file) => (file.path === SKILL_ENTRY_FILE ? { ...file, text } : file));

const getNameError = (name: string) => {
  if (!name) return "Enter a name.";
  if (name.length > SKILL_NAME_MAX_LENGTH)
    return `A name can be at most ${SKILL_NAME_MAX_LENGTH} characters.`;
  if (!SKILL_NAME_RE.test(name)) return SKILL_NAME_MESSAGE;
  if (isReservedSkillName(name)) return getReservedSkillNameMessage(name);
  return undefined;
};

const getDescriptionError = (description: string) => {
  if (!description.trim()) return "Describe when an agent should use this skill.";
  if (description.trim().length > SKILL_DESCRIPTION_MAX_LENGTH)
    return `A description can be at most ${SKILL_DESCRIPTION_MAX_LENGTH} characters.`;
  return undefined;
};

const VersionPending = ({
  failed: hasFailed,
  retrying,
  onRetry
}: {
  failed: boolean;
  retrying: boolean;
  onRetry?: () => unknown;
}) =>
  hasFailed ? (
    <EmptyState
      size="sm"
      media="bare"
      icon="alert"
      title="无法加载此版本"
      actions={
        onRetry ? (
          <Button variant="outline" icon="sync" loading={retrying} onClick={() => onRetry()}>
            重试
          </Button>
        ) : undefined
      }
    />
  ) : (
    <Loader label="正在加载版本" />
  );

const SaveActions = ({
  hasChanges,
  saving,
  onDiscard,
  onSave
}: {
  hasChanges: boolean;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) => (
  <Inline gap={8} align="center">
    {hasChanges && (
      <span className={styles.unsaved}>
        <span className={styles.dot} aria-hidden />
        未保存的更改
      </span>
    )}
    <Button
      variant="outline"
      disabledReason={
        (!hasChanges && "No changes to discard") ||
        (saving && "Wait for the save to finish") ||
        undefined
      }
      onClick={onDiscard}
    >
      放弃
    </Button>
    <Button
      variant="primary"
      disabledReason={hasChanges ? undefined : "No changes to save"}
      onClick={onSave}
    >
      保存版本
    </Button>
  </Inline>
);

const OlderVersionAlert = ({
  viewed,
  latest,
  canRollBack,
  loaded,
  onRollBack,
  onViewLatest
}: {
  viewed: number | null;
  latest: number;
  canRollBack: boolean;
  loaded: boolean;
  onRollBack: () => void;
  onViewLatest: () => void;
}) => (
  <Alert
    tone="info"
    actions={
      <Inline gap={8}>
        {canRollBack && (
          <Button
            variant="outline"
            size="sm"
            icon="history"
            disabledReason={loaded ? undefined : "Loading this version"}
            onClick={onRollBack}
          >
            回滚到此版本
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={onViewLatest}>
          查看最新
        </Button>
      </Inline>
    }
  >
    {`您当前正在查看 v${viewed}。代理将获取 v${latest}。`}
  </Alert>
);

export const CreateSkillDialog = ({
  projectId,
  initialName = "",
  notify = true,
  onCreated,
  onOpenChange
}: {
  projectId: string;
  initialName?: string;
  notify?: boolean;
  onCreated?: (skill: { id: string; name: string }) => void | Promise<void>;
  onOpenChange: (open: boolean) => void;
}) => {
  const create = useV4Adapter("agentVaultResources").useCreateSkill(projectId);
  const initialFiles = useMemo(
    () => [newDraftFile(SKILL_ENTRY_FILE, withHeader("", { name: initialName, description: "" }))],
    [initialName]
  );
  const [fields, setFields] = useState<THeaderFields>({ name: initialName, description: "" });
  const [files, setFiles] = useState(initialFiles);
  const [selectedPath, setSelectedPath] = useState(SKILL_ENTRY_FILE);
  const [uploading, setUploading] = useState(false);
  const completed = useRef(false);
  const dirty =
    fields.name !== initialName || Boolean(fields.description) || files !== initialFiles;
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: () => onOpenChange(false)
  });

  const entryHeader = splitFrontmatter(getEntryText(files)).frontmatter;
  const headerError = entryHeader === null ? null : getSkillHeaderError(entryHeader);
  const changedPaths = useMemo(
    () =>
      new Set(
        files
          .filter((file) => file.path !== SKILL_ENTRY_FILE || file.text !== initialFiles[0].text)
          .map((file) => file.path)
      ),
    [files, initialFiles]
  );

  const syncFieldsFromHeader = (text: string) => {
    const next = readHeaderFields(text);
    if (next) setFields(next);
  };

  const changeField = (key: (typeof HEADER_KEYS)[number], value: string) => {
    const nextText = setSkillHeaderValue(getEntryText(files), key, value);
    if (headerError) syncFieldsFromHeader(nextText);
    setFields((prev) => ({ ...prev, [key]: value }));
    setFiles((prev) => setEntryText(prev, setSkillHeaderValue(getEntryText(prev), key, value)));
  };

  const changeFiles = (next: TSkillDraftFile[]) => {
    const text = getEntryText(next);
    if (text !== getEntryText(files)) syncFieldsFromHeader(text);
    setFiles(next);
  };

  const loadUpload = ({ files: uploaded, isEntryOnly }: TSkillUpload) => {
    const drafts = toDraftFiles(uploaded);
    const next = isEntryOnly
      ? [drafts[0], ...files.filter((file) => file.path !== SKILL_ENTRY_FILE)]
      : drafts;
    const entry = next.find((file) => file.path === SKILL_ENTRY_FILE);
    let withEntry: TSkillDraftFile[];
    if (entry?.text && splitFrontmatter(entry.text).frontmatter !== null) {
      syncFieldsFromHeader(entry.text);
      withEntry = next;
    } else if (entry && entry.text !== null) {
      withEntry = setEntryText(next, withHeader(entry.text, fields));
    } else {
      withEntry = [
        newDraftFile(SKILL_ENTRY_FILE, withHeader("", fields)),
        ...next.filter((file) => file.path !== SKILL_ENTRY_FILE)
      ];
    }
    setFiles(sortSkillFiles(withEntry));
    setSelectedPath(SKILL_ENTRY_FILE);
  };

  const validate = () => {
    if (headerError) {
      setSelectedPath(SKILL_ENTRY_FILE);
      return { fields: { files: headerError } };
    }
    const next = {
      name: getNameError(fields.name),
      description: getDescriptionError(fields.description),
      files: splitFrontmatter(getEntryText(files)).body.trim()
        ? undefined
        : `Write the instructions in ${SKILL_ENTRY_FILE}.`
    };
    if (next.files) setSelectedPath(SKILL_ENTRY_FILE);
    if (!Object.values(next).some(Boolean)) return true;
    return {
      fields: Object.fromEntries(Object.entries(next).filter(([, message]) => message)) as Record<
        string,
        string
      >
    };
  };

  const complete = async () => {
    const text = getEntryText(files);
    const { frontmatter } = splitFrontmatter(text);
    const header = (frontmatter === null ? {} : parseSkillHeader(frontmatter)) ?? {};
    const entryText = HEADER_KEYS.reduce(
      (current, key) =>
        header[key] === fields[key] ||
        (key === "description" &&
          typeof header[key] === "string" &&
          toFieldText(header[key]) === fields[key])
          ? current
          : setSkillHeaderValue(current, key, fields[key]),
      text
    );
    let created: Awaited<ReturnType<typeof create.mutateAsync>>;
    try {
      created = await create.mutateAsync({ files: fromDraftFiles(setEntryText(files, entryText)) });
    } catch (error) {
      const message = errorMessage(error);
      if (message?.startsWith("A skill named")) return { fields: { name: message } };
      return readableFailure("Failed to create skill")(error);
    }
    const { skill } = created;
    if (notify) saved(`Skill ${skill.name} created`);
    completed.current = true;
    await onCreated?.(skill);
    return undefined;
  };

  return (
    <>
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        size="xl"
        open
        onOpenChange={(next) => {
          if (next || completed.current) {
            onOpenChange(next);
            return;
          }
          requestDiscard();
        }}
        title="创建技能"
        footerStart={
          <Button variant="outline" icon="upload" onClick={() => setUploading(true)}>
            上传
          </Button>
        }
        completeLabel="Create skill"
        onComplete={complete}
        steps={[
          {
            title: "技能",
            validate,
            fill: true,
            content: (
              <Stack gap={16} className={styles.createBody}>
                <Field label="名称" name="name" wide>
                  <Input
                    value={fields.name}
                    maxLength={SKILL_NAME_MAX_LENGTH}
                    placeholder="code-review"
                    spellCheck={false}
                    onChange={(event) => changeField("name", event.target.value)}
                  />
                </Field>
                <Field
                  label="描述"
                  name="description"
                  description="Agent 会读取此说明以决定何时使用该技能。"
                  wide
                >
                  <Input
                    value={fields.description}
                    maxLength={SKILL_DESCRIPTION_MAX_LENGTH}
                    onChange={(event) => changeField("description", event.target.value)}
                  />
                </Field>
                <Field group label="文件" name="files" error={headerError ?? undefined} wide>
                  <SkillFilesEditor
                    files={files}
                    selectedPath={selectedPath}
                    onSelect={setSelectedPath}
                    editable
                    defaultView="code"
                    onChange={changeFiles}
                    changedPaths={changedPaths}
                    fill
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      {uploading && (
        <SkillUploadDialog projectId={projectId} onOpenChange={setUploading} onLoad={loadUpload} />
      )}
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

export const DeleteSkillDialog = ({
  projectId,
  skill,
  onOpenChange,
  onDeleted
}: {
  projectId: string;
  skill?: { id: string; name: string; accessBundles: { id: string; name: string }[] };
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("agentVaultResources").useDeleteSkill(projectId);
  const bundles = skill?.accessBundles ?? [];
  return (
    <AlertDialog open={Boolean(skill)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="删除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${skill?.name ?? ""}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            {bundles.length
              ? "删除后会将其从下方的所有访问包中移除、吊销其直接授权并删除所有版本。此操作无法撤销。"
              : "此技能未包含在任何访问包中。其直接授权将被吊销，且所有版本都将被删除。此操作无法撤销。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {bundles.length > 0 && (
          <List
            label="访问包"
            title={`正被 ${bundles.length} 个访问包${bundles.length === 1 ? "" : "s"}使用`}
            variant="framed"
            size="sm"
          >
            {bundles.map((bundle) => (
              <ListRow
                key={bundle.id}
                value={bundle.id}
                label={bundle.name}
                title={bundle.name}
                media={<Icon name="package" />}
              />
            ))}
          </List>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!skill) return;
              try {
                await remove.mutateAsync(skill.id);
                saved(`Skill ${skill.name} deleted`);
                onOpenChange(false);
                onDeleted?.();
              } catch (error) {
                failed("Failed to delete skill", error);
              }
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const SkillVersionsTable = ({
  projectId,
  skill,
  viewed,
  disabledReason,
  onView
}: {
  projectId: string;
  skill: { id: string; name: string; latestVersion: number };
  viewed: number | null;
  disabledReason?: string;
  onView: (version: number) => void;
}) => {
  const { data: versions = [], isPending } = useV4Adapter("agentVaultResources").useSkillVersions(
    projectId,
    skill.id
  );
  const columns: DataTableColumn<TAgentVaultSkillVersion>[] = [
    {
      id: "version",
      header: "版本",
      width: 96,
      render: (version) => (
        <Button
          variant="link"
          underline="hover"
          disabledReason={disabledReason}
          onClick={() => onView(version.version)}
        >
          {`v${version.version}${version.version === skill.latestVersion ? " (latest)" : ""}`}
        </Button>
      )
    },
    {
      id: "created",
      header: "已发布",
      grow: true,
      render: (version) => <DateCell value={version.createdAt} />
    },
    {
      id: "files",
      header: "文件",
      width: 72,
      align: "end",
      render: (version) => <span>{version.fileCount}</span>
    },
    {
      id: "size",
      header: "大小",
      width: 96,
      align: "end",
      render: (version) => <Meta>{formatSkillBytes(version.sizeBytes)}</Meta>
    }
  ];
  return (
    <DataTable
      label={`${skill.name} 的版本`}
      rows={versions}
      columns={columns}
      getRowId={(version) => version.id}
      rowLabel={(version) => `v${version.version}`}
      loading={isPending}
      loadingRows={2}
      focusedRowId={
        versions.find((version) => version.version === (viewed ?? skill.latestVersion))?.id
      }
    />
  );
};

const SkillVersionHistorySheet = ({
  open,
  onOpenChange,
  ...props
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & Parameters<typeof SkillVersionsTable>[0]) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent size="md">
      <SheetHeader>
        <SheetTitle>版本历史</SheetTitle>
      </SheetHeader>
      <SheetBody>
        <SkillVersionsTable {...props} />
      </SheetBody>
    </SheetContent>
  </Sheet>
);

const RollBackSkillDialog = ({
  projectId,
  skill,
  version,
  onClose,
  onRolledBack
}: {
  projectId: string;
  skill: { id: string; name: string };
  version?: number;
  onClose: () => void;
  onRolledBack: () => void;
}) => {
  const restore = useV4Adapter("agentVaultResources").useRestoreSkillVersion(projectId);
  return (
    <AlertDialog open={version !== undefined} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要回滚到 v${version ?? ""} 吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            其文件将发布为新版本，Agent 将在下次启动时获取它们。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              if (version === undefined) return;
              try {
                const result = await restore.mutateAsync({ skillId: skill.id, version });
                if (result.unchanged)
                  toast({ tone: "neutral", title: "此版本已是最新版本。" });
                else
                  saved(`Rolled ${skill.name} back to v${version} as v${result.version.version}`);
                onRolledBack();
              } catch (error) {
                failed("Failed to roll back skill", error);
              }
              onClose();
            }}
          >
            回滚
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const SkillOptionsMenu = ({
  skillName,
  version,
  isOlder,
  locked,
  canUpload,
  canDelete,
  onUpload,
  onVersionHistory,
  onDelete
}: {
  skillName: string;
  version?: { version: number; files: TAgentVaultSkillFile[] };
  isOlder: boolean;
  locked: boolean;
  canUpload: boolean;
  canDelete: boolean;
  onUpload: () => void;
  onVersionHistory?: () => void;
  onDelete: () => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        variant="outline"
        layout="trigger"
        disabledReason={locked ? "Save or discard your changes first" : undefined}
      >
        选项
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {canUpload && (
        <DropdownMenuItem onSelect={onUpload}>
          <Icon name="upload" />
          上传新版本
        </DropdownMenuItem>
      )}
      <DropdownMenuItem
        disabledReason={version ? undefined : "Loading this version"}
        onSelect={() => version && downloadSkillVersion(skillName, version)}
      >
        <Icon name="download" />
        {version && isOlder ? `下载 v${version.version}` : "下载"}
      </DropdownMenuItem>
      {onVersionHistory && (
        <DropdownMenuItem onSelect={onVersionHistory}>
          <Icon name="history" />
          版本历史
        </DropdownMenuItem>
      )}
      {canDelete && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Icon name="trash" />
            删除技能
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenuContent>
  </DropdownMenu>
);

type TSkillEdit = {
  skillId: string;
  baseVersion: number;
  base: TSkillDraftFile[];
  draft: TSkillDraftFile[];
};

type TSkillSheetProps = {
  projectId: string;
  canEdit: boolean;
  canDelete: boolean;
  edit?: TSkillEdit;
  setEdit: Dispatch<SetStateAction<TSkillEdit | undefined>>;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onDeleted: () => void;
};

type TSkillSheetEditorProps = TSkillSheetProps & {
  skill: TAgentVaultSkillDetail;
  onRefetch?: () => unknown;
};

const SkillSheetEditor = ({
  projectId,
  skill,
  canEdit,
  canDelete,
  edit,
  setEdit,
  saving,
  setSaving,
  onDeleted,
  onRefetch
}: TSkillSheetEditorProps) => {
  const resources = useV4Adapter("agentVaultResources");
  const skillId = skill.id;
  const update = resources.useUpdateSkill(projectId);
  const [viewed, setViewed] = useState<number | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(SKILL_ENTRY_FILE);
  const [rollingBack, setRollingBack] = useState<number>();
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewChanges, setReviewChanges] = useState<TSkillFileChange[]>([]);
  const [conflict, setConflict] = useState<number>();
  const [showingVersions, setShowingVersions] = useState(false);

  const isOlder = viewed !== null && viewed !== skill.latestVersion;
  const olderVersionQuery = resources.useSkillVersion(
    projectId,
    skillId,
    isOlder ? viewed : undefined
  );
  const olderVersion = olderVersionQuery.data;
  const latestFiles = useMemo(() => toDraftFiles(skill.files), [skill]);
  const editable = canEdit && !isOlder;
  const shownFiles = useMemo(() => {
    if (isOlder) return toDraftFiles(olderVersion?.files ?? []);
    return edit ? edit.draft : latestFiles;
  }, [isOlder, olderVersion, edit, latestFiles]);
  const { changedPaths, hasChanges } = useMemo(
    () =>
      edit
        ? getChangedSkillPaths(edit.base, edit.draft)
        : { changedPaths: new Set<string>(), hasChanges: false },
    [edit]
  );
  const discardablePaths = useMemo(() => {
    const savedPaths = new Set(edit?.base.map((file) => file.path));
    return new Set([...changedPaths].filter((path) => savedPaths.has(path)));
  }, [edit, changedPaths]);
  const { requestDiscard: requestDiscardEdits, discardDialogProps } = useDiscardChangesGuard({
    isDirty: hasChanges,
    onDiscard: () => setEdit(undefined)
  });

  const latestKnownVersion = Math.max(skill.latestVersion, conflict ?? 0);
  const newerVersion = edit && latestKnownVersion > edit.baseVersion ? latestKnownVersion : null;
  const shownVersion = isOlder
    ? olderVersion
    : { version: skill.latestVersion, files: skill.files };

  const changeFiles = (draft: TSkillDraftFile[]) =>
    setEdit((prev) => {
      const current = (prev?.skillId === skill.id ? prev : undefined) ?? {
        skillId: skill.id,
        baseVersion: skill.latestVersion,
        base: latestFiles,
        draft: latestFiles
      };
      return { ...current, draft };
    });

  const discardFile = (path: string) =>
    setEdit((prev) => {
      const savedFile = prev?.base.find((file) => file.path === path);
      if (!prev || !savedFile) return prev;
      return {
        ...prev,
        draft: prev.draft.map((file) => (file.path === path ? savedFile : file))
      };
    });

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    try {
      const { version, unchanged } = await update.mutateAsync({
        skillId: skill.id,
        files: fromDraftFiles(edit.draft),
        ...(newerVersion === null && { baseVersion: edit.baseVersion })
      });
      if (unchanged)
        toast({
          tone: "neutral",
          title: `无变更。版本 ${version.version} 已包含这些文件。`
        });
      else saved(`Saved version ${version.version} of ${skill.name}`);
      setConflict(undefined);
      setReviewing(false);
      setEdit(undefined);
      setViewed(null);
    } catch (error) {
      if (error instanceof SkillVersionConflictError) setConflict(error.latestVersion);
      else failed("Failed to save skill", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle>{skill.name}</SheetTitle>
        <SheetDescription>{skill.description}</SheetDescription>
      </SheetHeader>
      <SheetBody className={styles.skillBody}>
        {isOlder && (
          <OlderVersionAlert
            viewed={viewed}
            latest={skill.latestVersion}
            canRollBack={canEdit}
            loaded={Boolean(olderVersion)}
            onRollBack={() => setRollingBack(viewed ?? undefined)}
            onViewLatest={() => setViewed(null)}
          />
        )}
        {isOlder && !olderVersion ? (
          <VersionPending
            failed={Boolean(olderVersionQuery.error)}
            retrying={Boolean(olderVersionQuery.isFetching)}
            onRetry={olderVersionQuery.refetch}
          />
        ) : (
          <SkillFilesEditor
            key={shownVersion?.version}
            files={shownFiles}
            selectedPath={selectedPath}
            onSelect={setSelectedPath}
            editable={editable}
            onChange={changeFiles}
            changedPaths={changedPaths}
            discardablePaths={discardablePaths}
            onDiscardFile={discardFile}
            fill
          />
        )}
      </SheetBody>
      <SheetFooter>
        <Inline gap={8} justify="between" align="center" style={{ width: "100%" }}>
          <SkillOptionsMenu
            skillName={skill.name}
            version={shownVersion}
            isOlder={isOlder}
            locked={hasChanges}
            canUpload={canEdit}
            canDelete={canDelete}
            onUpload={() => setUploading(true)}
            onVersionHistory={canEdit ? () => setShowingVersions(true) : undefined}
            onDelete={() => setDeleting(true)}
          />
          {editable && (
            <SaveActions
              hasChanges={hasChanges}
              saving={saving}
              onDiscard={requestDiscardEdits}
              onSave={() => {
                if (!edit) return;
                onRefetch?.();
                setReviewChanges(getSkillFileChanges(edit.base, edit.draft));
                setReviewing(true);
              }}
            />
          )}
        </Inline>
      </SheetFooter>
      <SkillVersionHistorySheet
        open={showingVersions}
        onOpenChange={setShowingVersions}
        skill={skill}
        projectId={projectId}
        viewed={viewed}
        disabledReason={hasChanges ? "Save or discard your changes first" : undefined}
        onView={(version) => {
          setViewed(version);
          setShowingVersions(false);
        }}
      />
      <SaveSkillVersionSheet
        open={reviewing}
        onOpenChange={setReviewing}
        skillName={skill.name}
        nextVersion={latestKnownVersion + 1}
        newerVersion={newerVersion}
        changes={reviewChanges}
        pending={saving}
        onSave={save}
      />
      {uploading && (
        <SkillUploadDialog
          projectId={projectId}
          skill={skill}
          onOpenChange={setUploading}
          onSaved={() => {
            setEdit(undefined);
            setViewed(null);
          }}
        />
      )}
      <RollBackSkillDialog
        projectId={projectId}
        skill={skill}
        version={rollingBack}
        onClose={() => setRollingBack(undefined)}
        onRolledBack={() => {
          setEdit(undefined);
          setViewed(null);
        }}
      />
      <DeleteSkillDialog
        projectId={projectId}
        skill={deleting ? skill : undefined}
        onOpenChange={setDeleting}
        onDeleted={onDeleted}
      />
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

const SkillSheetBody = ({ skillId, ...props }: TSkillSheetProps & { skillId: string }) => {
  const {
    data: skill,
    isPending,
    error,
    refetch
  } = useV4Adapter("agentVaultResources").useSkill(props.projectId, skillId);
  if (isPending) return <Loader size="page" label="正在加载技能" />;
  if (!skill && error && !(axios.isAxiosError(error) && error.response?.status === 404))
    return (
      <SheetBody>
        <EmptyState
          icon="alert"
          title="无法加载此技能"
          actions={
            refetch ? (
              <Button variant="outline" onClick={() => refetch()}>
                重试
              </Button>
            ) : undefined
          }
        />
      </SheetBody>
    );
  if (!skill)
    return (
      <SheetBody>
        <EmptyState
          icon="book"
          title="未找到技能"
          description="此技能已被删除，或您没有访问权限。"
        />
      </SheetBody>
    );
  return <SkillSheetEditor skill={skill} onRefetch={refetch} {...props} />;
};

export const SkillSheet = ({
  projectId,
  skillId,
  canEdit,
  canDelete,
  onOpenChange,
  onDeleted
}: {
  projectId: string;
  skillId?: string;
  canEdit: boolean;
  canDelete: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) => {
  const [storedEdit, setEdit] = useState<TSkillEdit>();
  const [saving, setSaving] = useState(false);
  const edit = storedEdit?.skillId === skillId ? storedEdit : undefined;
  const hasChanges = edit ? getChangedSkillPaths(edit.base, edit.draft).hasChanges : false;
  const close = () => {
    setEdit(undefined);
    onOpenChange(false);
  };
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: hasChanges,
    onDiscard: close
  });

  return (
    <>
      <Sheet open={Boolean(skillId)} onOpenChange={(open) => !open && requestDiscard()}>
        <SheetContent size="xl" pending={saving}>
          {skillId && (
            <SkillSheetBody
              key={skillId}
              projectId={projectId}
              skillId={skillId}
              canEdit={canEdit}
              canDelete={canDelete}
              edit={edit}
              setEdit={setEdit}
              saving={saving}
              setSaving={setSaving}
              onDeleted={() => {
                if (!onDeleted) return close();
                setEdit(undefined);
                return onDeleted();
              }}
            />
          )}
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

import { useEffect, useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  CheckIcon,
  ClipboardCopyIcon,
  InfoIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  SecretSyncMoveWarning,
  useSecretSyncMoveWarning
} from "@app/components/secret-syncs/SecretSyncMoveWarning";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  DocumentationLinkBadge,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldDescription,
  FieldLabel,
  Label,
  SecretPathInput,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useDebounce } from "@app/hooks";
import {
  useGetOrCreateFolder,
  useListProjectEnvironmentsFolders
} from "@app/hooks/api/secretFolders/queries";
import { useDuplicateSecret } from "@app/hooks/api/secrets";

import {
  overviewCountBucket,
  OverviewFlowHandle,
  overviewResponsePhase,
  useOverviewTelemetry
} from "../../OverviewTelemetry";
import { SecretConflictsDialog } from "../SecretConflictsDialog";
import { type CopySecretsErrorKind, getCopySecretsErrorKind } from "./copySecrets.data";
import type {
  CopySecretsAttributes,
  CopySecretsEnvironment,
  CopySecretsFolder,
  CopySecretsInvocation,
  CopySecretsSource
} from "./copySecrets.types";
import {
  chunkCopySecretIds,
  getCopyDestinationFolderPaths,
  getCopySecretConflicts,
  getInitialCopyState,
  getInvocationCopySelection,
  getMissingCopyFolderCreationSteps,
  getRelativeCopyPath,
  groupCopySecretsRequests,
  isCopyingToSameLocation,
  isCopySecretSelectable,
  joinCopyPath,
  normalizeCopyPath
} from "./copySecrets.utils";
import { CopySecretsProperties } from "./CopySecretsProperties";
import { CopySecretsSecretTree, type PreviewFilter } from "./CopySecretsSecretTree";
import { useCopySecretsQuery } from "./useCopySecretsQuery";

type Props = {
  projectId: string;
  isOpen: boolean;
  invocation: CopySecretsInvocation | null;
  environments: CopySecretsEnvironment[];
  canCreateFoldersAt: (environment: string, secretPath: string) => boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCompleted?: (copiedSecretIds: string[]) => void;
};

const DOCUMENTATION_URL =
  "https://infisical.com/docs/documentation/platform/folder#replicating-folder-contents";

const CopySecretsAccessError = ({ kind }: { kind: Exclude<CopySecretsErrorKind, "unknown"> }) => (
  <div className="flex h-full items-center">
    <Alert variant="danger">
      <AlertTitle>
        {kind === "unauthorized" ? "需要组织访问权限" : "访问被拒绝"}
      </AlertTitle>
      <AlertDescription>
        {kind === "unauthorized"
          ? "您的会话不包含对此组织的访问权限。请重新登录或切换组织。"
          : "您无权查看此位置的密钥。"}
      </AlertDescription>
    </Alert>
  </div>
);

const CopySecretsSession = ({
  projectId,
  isOpen,
  invocation,
  environments,
  canCreateFoldersAt,
  onOpenChange,
  onCompleted
}: Props & { invocation: CopySecretsInvocation }) => {
  const overviewTelemetry = useOverviewTelemetry();
  const [telemetry] = useState(overviewTelemetry);
  const sessionOwner = useRef<object>(undefined);
  const sessionFlow = useRef<OverviewFlowHandle>(undefined);
  const flow = {
    action: "copy" as const,
    resourceType: "mixed" as const,
    source: invocation.origin === "toolbar" ? ("menu" as const) : invocation.origin,
    destination: "environment" as const
  };
  useEffect(() => {
    sessionOwner.current = {};
    sessionFlow.current = telemetry.openFlow(flow, { cancelOnScopeChange: false });
    return () => {
      sessionFlow.current?.flow({ phase: "canceled" });
      sessionFlow.current = undefined;
      sessionOwner.current = undefined;
    };
  }, [telemetry, invocation.origin]);
  const closeSheet = (open: boolean, owner = sessionOwner.current) => {
    if (!owner || owner !== sessionOwner.current) return;
    if (!open) sessionFlow.current?.flow({ phase: "canceled" });
    onOpenChange(open);
    if (!open) {
      sessionFlow.current = undefined;
      sessionOwner.current = undefined;
    }
  };
  const initialState = getInitialCopyState(invocation, environments);
  const [sourceEnvironmentSlug, setSourceEnvironmentSlug] = useState(
    initialState.sourceEnvironmentSlug
  );
  const [sourcePath, setSourcePath] = useState(initialState.sourcePath);
  const [destinationEnvironmentSlug, setDestinationEnvironmentSlug] = useState(
    initialState.destinationEnvironmentSlug
  );
  const [destinationPath, setDestinationPath] = useState(initialState.destinationPath);
  const [destinationPreviewFilter, setDestinationPreviewFilter] =
    useState<PreviewFilter>("changes");
  // Null keeps invocation selection pending until the current source has loaded.
  const [selection, setSelection] = useState<{ secretIds: string[]; folderPaths: string[] } | null>(
    null
  );
  const [attributes, setAttributes] = useState<CopySecretsAttributes>({
    value: true,
    comment: true,
    tags: true,
    metadata: true,
    skipMultilineEncoding: true
  });
  const includeValues = attributes.value;
  const [shouldOverwrite, setShouldOverwrite] = useState(false);
  const [isConflictDialogOpen, setIsConflictDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [debouncedSourcePath] = useDebounce(sourcePath, 250);
  const [debouncedDestinationPath] = useDebounce(destinationPath, 250);
  const normalizedSourcePath = normalizeCopyPath(sourcePath);
  const normalizedDestinationPath = normalizeCopyPath(destinationPath);
  const foldersQuery = useListProjectEnvironmentsFolders(projectId, {
    enabled: isOpen,
    staleTime: 0
  });
  const sourceFolders = (foldersQuery.data?.[sourceEnvironmentSlug]?.folders ?? [])
    .filter(({ path }) => getRelativeCopyPath(path, normalizedSourcePath) !== null)
    .map(({ path }) => ({ path: normalizeCopyPath(path) }));
  const destinationFolders = (foldersQuery.data?.[destinationEnvironmentSlug]?.folders ?? [])
    .filter(({ path }) => getRelativeCopyPath(path, normalizedDestinationPath) !== null)
    .map(({ path }) => ({ path: normalizeCopyPath(path) }));
  const isSourcePathSettled = normalizedSourcePath === normalizeCopyPath(debouncedSourcePath);
  const isDestinationPathSettled =
    normalizedDestinationPath === normalizeCopyPath(debouncedDestinationPath);
  const sourceQuery = useCopySecretsQuery({
    projectId,
    environment: sourceEnvironmentSlug,
    secretPath: normalizedSourcePath,
    enabled: isOpen && !isSubmitting && foldersQuery.isSuccess && isSourcePathSettled
  });
  const destinationQuery = useCopySecretsQuery({
    projectId,
    environment: destinationEnvironmentSlug,
    secretPath: normalizedDestinationPath,
    enabled: isOpen && !isSubmitting && foldersQuery.isSuccess && isDestinationPathSettled
  });
  const sourceSecrets = sourceQuery.data ?? [];
  const invocationSelection = getInvocationCopySelection({
    invocation,
    sourcePath: normalizedSourcePath,
    secrets: sourceSecrets,
    folders: sourceFolders
  });
  const currentSelection = selection ?? invocationSelection;
  const selectedSecrets = sourceSecrets.filter(
    (secret) => isCopySecretSelectable(secret) && currentSelection.secretIds.includes(secret.id)
  );
  const selectedIds = selectedSecrets.map(({ id }) => id);
  const selectedFolderPaths = sourceFolders
    .filter(({ path }) => path !== "/" && currentSelection.folderPaths.includes(path))
    .map(({ path }) => path);
  const sourceEnvironment = environments.find(({ slug }) => slug === sourceEnvironmentSlug) ?? null;
  const destinationEnvironment =
    environments.find(({ slug }) => slug === destinationEnvironmentSlug) ?? null;
  const requestGroups = groupCopySecretsRequests({
    secrets: selectedSecrets,
    sourceRootPath: normalizedSourcePath,
    destinationRootPath: normalizedDestinationPath,
    includeValues
  });
  const secretSyncWarning = useSecretSyncMoveWarning(
    projectId,
    sourceEnvironmentSlug &&
      destinationEnvironmentSlug &&
      isSourcePathSettled &&
      isDestinationPathSettled
      ? requestGroups.map((group) => ({
          source: { environment: sourceEnvironmentSlug, secretPath: group.sourcePath },
          destination: {
            environment: destinationEnvironmentSlug,
            secretPath: group.destinationPath
          }
        }))
      : []
  );
  const destinationFolderPaths = getCopyDestinationFolderPaths({
    folderPaths: selectedFolderPaths,
    sourceRootPath: normalizedSourcePath,
    destinationRootPath: normalizedDestinationPath
  });
  const destinationPaths = [
    ...new Set([
      ...destinationFolderPaths,
      ...requestGroups.map(({ destinationPath: path }) => path)
    ])
  ];
  const destinationFolderSteps = getMissingCopyFolderCreationSteps({
    paths: destinationPaths,
    existingFolderPaths: (foldersQuery.data?.[destinationEnvironmentSlug]?.folders ?? []).map(
      ({ path }) => path
    )
  });
  const previewFolders: CopySecretsFolder[] = [...destinationFolders];
  const existingFolderPaths = new Set(destinationFolders.map(({ path }) => path));
  destinationFolderSteps.forEach(({ parentPath, name }) => {
    const path = joinCopyPath(parentPath, name);
    if (!existingFolderPaths.has(path)) {
      previewFolders.push({ path, previewStatus: "new" });
      existingFolderPaths.add(path);
    }
  });
  const sourceErrorKind = getCopySecretsErrorKind(foldersQuery.error, sourceQuery.error);
  const destinationErrorKind = getCopySecretsErrorKind(foldersQuery.error, destinationQuery.error);
  const isSourceLoading =
    !sourceErrorKind &&
    (!isSourcePathSettled ||
      foldersQuery.isPending ||
      foldersQuery.isFetching ||
      sourceQuery.isPending ||
      sourceQuery.isFetching);
  const isDestinationLoading =
    !destinationErrorKind &&
    (!isDestinationPathSettled ||
      foldersQuery.isPending ||
      foldersQuery.isFetching ||
      destinationQuery.isPending ||
      destinationQuery.isFetching);
  const unavailableValueCount = includeValues
    ? selectedSecrets.filter(({ isValueHidden }) => isValueHidden).length
    : 0;
  const selectedItemCount = selectedIds.length + selectedFolderPaths.length;
  const selectionLabel = selectedFolderPaths.length
    ? `${selectedIds.length} secrets and ${selectedFolderPaths.length} folders`
    : `${selectedIds.length} ${selectedIds.length === 1 ? "secret" : "secrets"}`;
  let bulkSelectionSummary: string | undefined;
  if (invocation.origin === "bulk") {
    const count = invocation.selectedSecretCount + invocation.folderNames.length;
    const availableSecretCount = sourceSecrets.filter(
      (secret) =>
        isCopySecretSelectable(secret) &&
        normalizeCopyPath(secret.path) === normalizedSourcePath &&
        Object.values(invocation.secretsByEnvironment)
          .flat()
          .some(({ name }) => name === secret.name)
    ).length;
    const availableFolderCount = invocation.folderNames.filter((name) =>
      sourceFolders.some(({ path }) => path === joinCopyPath(normalizedSourcePath, name))
    ).length;
    if (!sourceEnvironment) {
      bulkSelectionSummary = `${count} selected items. Choose a source environment to confirm availability.`;
    } else if (isSourceLoading) {
      bulkSelectionSummary = "Checking selected items in this source…";
    } else if (availableSecretCount + availableFolderCount < count) {
      bulkSelectionSummary = `${availableSecretCount + availableFolderCount} of ${count} originally selected items are available in ${sourceEnvironment.name} at ${normalizedSourcePath}. Unavailable items won’t be copied.`;
    }
  }
  const destinationContents: CopySecretsSource[] = (() => {
    const contents: CopySecretsSource[] = (destinationQuery.data ?? []).map((secret) => ({
      ...secret
    }));
    const byLocation = new Map(
      contents.map((secret) => [`${normalizeCopyPath(secret.path)}\u0000${secret.name}`, secret])
    );
    const destinationPathBySourcePath = new Map(
      requestGroups.map((group) => [group.sourcePath, group.destinationPath])
    );

    selectedSecrets.forEach((secret) => {
      const path = destinationPathBySourcePath.get(normalizeCopyPath(secret.path));
      if (!path) return;
      const key = `${path}\u0000${secret.name}`;
      const existing = byLocation.get(key);
      if (existing) {
        existing.previewStatus = shouldOverwrite ? "overwrite" : "conflict";
        existing.isValueHidden = secret.isValueHidden;
        return;
      }
      const incoming = {
        id: `incoming-${secret.id}`,
        name: secret.name,
        isValueHidden: secret.isValueHidden,
        path,
        previewStatus: "new" as const
      };
      contents.push(incoming);
      byLocation.set(key, incoming);
    });

    return contents;
  })();
  const conflictingSecrets = getCopySecretConflicts({
    secrets: selectedSecrets,
    destinationSecrets: destinationQuery.data ?? [],
    requestGroups
  });
  const hasDestinationConflicts = !isDestinationLoading && conflictingSecrets.length > 0;
  const disabledReason = (() => {
    if (!sourceEnvironmentSlug || !destinationEnvironmentSlug)
      return "Choose source and destination environments";
    if (!normalizedSourcePath || !normalizedDestinationPath)
      return "Choose source and destination paths";
    if (
      isCopyingToSameLocation({
        sourceEnvironment: sourceEnvironmentSlug,
        destinationEnvironment: destinationEnvironmentSlug,
        sourcePath: normalizedSourcePath,
        destinationPath: normalizedDestinationPath
      })
    )
      return "Choose a different destination path";
    if (sourceErrorKind === "unauthorized") return "Organization access is required";
    if (sourceErrorKind === "forbidden") return "Source access is required";
    if (sourceErrorKind) return "Source secrets couldn't be loaded";
    if (isSourceLoading) return "Loading source secrets";
    if (destinationErrorKind === "unauthorized") return "Organization access is required";
    if (destinationErrorKind === "forbidden") return "Destination access is required";
    if (isDestinationLoading) return "Loading destination secrets";
    if (!selectedItemCount) return "Select at least one secret or folder";
    if (secretSyncWarning.isChecking) return "Checking the destination for secret syncs";
    if (secretSyncWarning.isBlockingSubmit) return "Confirm the secret sync warning to copy";
    if (
      destinationFolderSteps.some(
        ({ parentPath }) => !canCreateFoldersAt(destinationEnvironmentSlug, parentPath)
      )
    )
      return "Folder create permission is required for the missing destination path";
    return undefined;
  })();

  const duplicateSecret = useDuplicateSecret();
  const getOrCreateFolder = useGetOrCreateFolder();

  const copySecrets = async ({
    shouldOverwrite: overwriteExisting,
    skippedSecretIds = []
  }: {
    shouldOverwrite: boolean;
    skippedSecretIds?: string[];
  }) => {
    const owner = sessionOwner.current;
    setIsSubmitting(true);
    const attempt = telemetry.startFlow({
      ...flow,
      countBucket: overviewCountBucket(selectedItemCount)
    });
    let receivedCount = 0;
    let receivedApprovalCount = 0;
    let receivedFolderCount = 0;
    try {
      const skippedIds = new Set(skippedSecretIds);
      const copiedSecretIds = selectedIds.filter((id) => !skippedIds.has(id));
      const copyRequestGroups = requestGroups
        .map((group) => ({
          ...group,
          secretIds: group.secretIds.filter((id) => !skippedIds.has(id))
        }))
        .filter(({ secretIds }) => secretIds.length > 0);
      await destinationFolderSteps.reduce(async (previous, { parentPath, name }) => {
        await previous;
        await getOrCreateFolder.mutateAsync({
          projectId,
          environment: destinationEnvironmentSlug,
          path: parentPath,
          name
        });
        receivedFolderCount += 1;
      }, Promise.resolve());

      const results = await copyRequestGroups.reduce<Promise<Array<{ approvalCount: number }>>>(
        async (previousResults, group) => {
          const accumulated = await previousResults;
          const groupResults = await chunkCopySecretIds(group.secretIds).reduce<
            Promise<Array<{ approvalCount: number }>>
          >(async (previousChunks, secretIds) => {
            const chunks = await previousChunks;
            const response = await duplicateSecret.mutateAsync({
              projectId,
              sourceEnvironment: sourceEnvironmentSlug,
              sourceSecretPath: group.sourcePath,
              destinationEnvironment: destinationEnvironmentSlug,
              destinationSecretPath: group.destinationPath,
              secretIds,
              shouldOverwrite: overwriteExisting,
              attributesToCopy: {
                ...attributes,
                value: group.includeValues
              }
            });
            receivedCount += response.results.filter((result) => !("approval" in result)).length;
            receivedApprovalCount += response.results.filter(
              (result) => "approval" in result
            ).length;
            return [
              ...chunks,
              { approvalCount: response.results.filter((result) => "approval" in result).length }
            ];
          }, Promise.resolve([]));
          return [...accumulated, ...groupResults];
        },
        Promise.resolve([])
      );

      const approvalCount = results.reduce((count, result) => count + result.approvalCount, 0);
      attempt.flow({
        ...flow,
        phase: overviewResponsePhase(receivedCount + receivedFolderCount, approvalCount, 0),
        countBucket: overviewCountBucket(copiedSecretIds.length + selectedFolderPaths.length),
        responseCountBucket: overviewCountBucket(receivedCount + receivedFolderCount),
        approvalCountBucket: overviewCountBucket(receivedApprovalCount)
      });
      const skippedCount = skippedSecretIds.length;
      let notificationText = `${copiedSecretIds.length} ${
        copiedSecretIds.length === 1 ? "secret" : "secrets"
      } copied`;
      if (selectedFolderPaths.length > 0) {
        notificationText += `; ${selectedFolderPaths.length} ${selectedFolderPaths.length === 1 ? "folder" : "folders"} copied`;
      }
      if (approvalCount > 0) {
        notificationText = `${approvalCount} ${
          approvalCount === 1 ? "copy requires" : "copies require"
        } approval`;
      } else if (copiedSecretIds.length === 0 && skippedCount > 0) {
        notificationText = `${skippedCount} conflicting ${
          skippedCount === 1 ? "secret" : "secrets"
        } skipped`;
      }
      if (skippedCount > 0 && copiedSecretIds.length > 0) {
        notificationText += `; ${skippedCount} ${
          skippedCount === 1 ? "conflict" : "conflicts"
        } skipped`;
      }
      createNotification({
        type:
          approvalCount > 0 || (!copiedSecretIds.length && !selectedFolderPaths.length)
            ? "info"
            : "success",
        text: notificationText
      });
      if (owner && owner === sessionOwner.current) {
        onCompleted?.(copiedSecretIds);
        closeSheet(false, owner);
      }
    } catch {
      attempt.flow({
        ...flow,
        phase:
          receivedCount + receivedFolderCount + receivedApprovalCount
            ? "partial-response"
            : "failed",
        responseCountBucket: overviewCountBucket(receivedCount + receivedFolderCount),
        approvalCountBucket: overviewCountBucket(receivedApprovalCount)
      });
      // Mutation failures are surfaced by the global React Query error handler.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (disabledReason || isSubmitting) return;

    if (conflictingSecrets.length > 0 && !shouldOverwrite) {
      setIsConflictDialogOpen(true);
      return;
    }

    await copySecrets({ shouldOverwrite });
  };

  const handleConflictResolution = async (resolution: "overwrite" | "skip") => {
    if (disabledReason || isSubmitting) return;
    setIsConflictDialogOpen(false);
    await copySecrets({
      shouldOverwrite: resolution === "overwrite",
      skippedSecretIds:
        resolution === "skip" ? conflictingSecrets.map(({ sourceSecretId }) => sourceSecretId) : []
    });
  };

  let sourceContent = (
    <CopySecretsSecretTree
      secrets={sourceSecrets}
      folders={sourceFolders}
      selectedFolderPaths={selectedFolderPaths}
      sourcePath={normalizedSourcePath}
      selectedIds={selectedIds}
      isDisabled={isSubmitting}
      onSelectionChange={(secretIds, folderPaths) => setSelection({ secretIds, folderPaths })}
    />
  );
  if (!sourceEnvironmentSlug) {
    sourceContent = (
      <Empty className="h-full border">
        <EmptyHeader>
          <EmptyTitle>选择源环境</EmptyTitle>
          <EmptyDescription>选择一个环境以浏览其密钥。</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  } else if (isSourceLoading) {
    sourceContent = (
      <div
        className="flex h-full flex-col gap-3 rounded-md border border-border bg-container p-4"
        aria-label="正在加载源密钥"
      >
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={`copy-secrets-skeleton-${index + 1}`} className="h-9 w-full" />
        ))}
      </div>
    );
  } else if (sourceErrorKind === "unauthorized" || sourceErrorKind === "forbidden") {
    sourceContent = <CopySecretsAccessError kind={sourceErrorKind} />;
  } else if (sourceErrorKind) {
    sourceContent = (
      <div className="flex h-full items-center">
        <Alert variant="danger">
          <AlertTitle>无法加载密钥</AlertTitle>
          <AlertDescription>
            请检查源位置和访问权限后重试。
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                foldersQuery.refetch();
                sourceQuery.refetch();
              }}
            >
              重试
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  let destinationContent = (
    <CopySecretsSecretTree
      secrets={destinationContents}
      folders={previewFolders}
      sourcePath={normalizedDestinationPath}
      selectedIds={[]}
      isReadOnly
      showChangesFilter
      previewFilter={destinationPreviewFilter}
      onPreviewFilterChange={setDestinationPreviewFilter}
      idPrefix="copy-secrets-destination"
      onSelectionChange={() => undefined}
    />
  );
  if (!destinationEnvironmentSlug) {
    destinationContent = (
      <Empty className="h-full border">
        <EmptyHeader>
          <EmptyTitle>选择目标环境</EmptyTitle>
          <EmptyDescription>选择一个环境以预览副本。</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  } else if (isDestinationLoading) {
    destinationContent = (
      <div
        className="flex h-full flex-col gap-3 rounded-md border border-border bg-container p-4"
        aria-label="正在加载目标密钥"
      >
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={`copy-destination-skeleton-${index + 1}`} className="h-9 w-full" />
        ))}
      </div>
    );
  } else if (destinationErrorKind === "unauthorized" || destinationErrorKind === "forbidden") {
    destinationContent = <CopySecretsAccessError kind={destinationErrorKind} />;
  } else if (destinationErrorKind) {
    destinationContent = (
      <div className="flex h-full items-center">
        <Alert variant="warning">
          <AlertTitle>无法预览目标位置</AlertTitle>
          <AlertDescription>
            无法加载现有密钥。您仍可在此处复制，或重试。
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                foldersQuery.refetch();
                destinationQuery.refetch();
              }}
            >
              重试
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !isSubmitting && closeSheet(open)}>
        <SheetContent size="workspace" className="w-full sm:w-3/4">
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => event.preventDefault()}
          >
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                复制密钥
                <DocumentationLinkBadge href={DOCUMENTATION_URL} />
              </SheetTitle>
              <SheetDescription>
                在项目位置之间执行一次性密钥复制。
              </SheetDescription>
            </SheetHeader>

            <div className="@container/copy-sheet flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4">
              <div className="grid min-h-0 flex-1 gap-4 @xl/copy-sheet:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)] @xl/copy-sheet:grid-rows-[auto_minmax(0,1fr)] @xl/copy-sheet:gap-x-2 @xl/copy-sheet:gap-y-3">
                <section
                  className="flex min-h-0 min-w-0 flex-col gap-3 @xl/copy-sheet:col-start-1 @xl/copy-sheet:row-span-2 @xl/copy-sheet:row-start-1 @xl/copy-sheet:grid @xl/copy-sheet:grid-cols-[minmax(0,1fr)] @xl/copy-sheet:grid-rows-subgrid"
                  aria-labelledby="copy-source-contents-heading"
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <h3
                      id="copy-source-contents-heading"
                      className="text-sm font-normal text-foreground"
                    >
                      来源
                    </h3>
                    <div className="grid grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] gap-2">
                      <Field>
                        <FieldLabel htmlFor="copy-secrets-source-environment" className="sr-only">
                          源环境
                        </FieldLabel>
                        <Combobox
                          id="copy-secrets-source-environment"
                          modal
                          value={sourceEnvironment}
                          options={environments}
                          isDisabled={isSubmitting}
                          placeholder="Environment..."
                          searchPlaceholder="搜索环境..."
                          searchAriaLabel="Search source environments"
                          getOptionLabel={({ name }) => name}
                          getOptionValue={({ slug }) => slug}
                          renderOptionIndicator={
                            invocation.origin === "bulk" &&
                            normalizedSourcePath === normalizeCopyPath(invocation.sourcePath)
                              ? ({ slug }, { isSelected }) => (
                                  <span className="flex items-center gap-2">
                                    <span className="flex size-4 items-center justify-center">
                                      {isSelected && <CheckIcon className="size-4" />}
                                    </span>
                                    <span className="text-xs text-muted">
                                      {`${(invocation.secretsByEnvironment[slug]?.length ?? 0) + (invocation.foldersByEnvironment[slug]?.length ?? 0)}/${invocation.selectedSecretCount + invocation.folderNames.length}`}
                                    </span>
                                  </span>
                                )
                              : undefined
                          }
                          onValueChange={(environment) => {
                            setSourceEnvironmentSlug(environment?.slug ?? "");
                            setSelection(null);
                          }}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="copy-secrets-source-path" className="sr-only">
                          源路径
                        </FieldLabel>
                        <SecretPathInput
                          id="copy-secrets-source-path"
                          projectId={projectId}
                          environment={sourceEnvironmentSlug}
                          value={sourcePath}
                          disabled={isSubmitting}
                          onChange={(path) => {
                            setSourcePath(path);
                            setSelection(null);
                          }}
                        />
                      </Field>
                    </div>
                    {bulkSelectionSummary && (
                      <FieldDescription isOpen aria-live="polite">
                        {bulkSelectionSummary}
                      </FieldDescription>
                    )}
                    {unavailableValueCount > 0 && (
                      <p className="text-xs text-muted" aria-live="polite">
                        {`所选的 ${unavailableValueCount} ${unavailableValueCount === 1 ? "key has" : "keys have"} 无值访问权限，复制时将不包含值。目标中的现有值将保留。`}
                      </p>
                    )}
                  </div>
                  <div className="min-h-0 min-w-0 flex-1">{sourceContent}</div>
                </section>
                <div
                  className="flex items-center justify-center text-muted @xl/copy-sheet:col-start-2 @xl/copy-sheet:row-start-2"
                  aria-hidden
                >
                  <ArrowDownIcon className="size-4 @xl/copy-sheet:hidden" />
                  <ArrowRightIcon className="hidden size-4 @xl/copy-sheet:block" />
                </div>
                <section
                  className="flex min-h-0 min-w-0 flex-col gap-3 @xl/copy-sheet:col-start-3 @xl/copy-sheet:row-span-2 @xl/copy-sheet:row-start-1 @xl/copy-sheet:grid @xl/copy-sheet:grid-cols-[minmax(0,1fr)] @xl/copy-sheet:grid-rows-subgrid"
                  aria-labelledby="copy-destination-contents-heading"
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <h3
                      id="copy-destination-contents-heading"
                      className="text-sm font-normal text-foreground"
                    >
                      目标
                    </h3>
                    <div className="grid grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] gap-2">
                      <Field>
                        <FieldLabel
                          htmlFor="copy-secrets-destination-environment"
                          className="sr-only"
                        >
                          目标环境
                        </FieldLabel>
                        <Combobox
                          id="copy-secrets-destination-environment"
                          modal
                          value={destinationEnvironment}
                          options={environments}
                          isDisabled={isSubmitting}
                          placeholder="Environment..."
                          searchPlaceholder="搜索环境..."
                          searchAriaLabel="Search destination environments"
                          getOptionLabel={({ name }) => name}
                          getOptionValue={({ slug }) => slug}
                          onValueChange={(environment) =>
                            setDestinationEnvironmentSlug(environment?.slug ?? "")
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="copy-secrets-destination-path" className="sr-only">
                          目标路径
                        </FieldLabel>
                        <SecretPathInput
                          id="copy-secrets-destination-path"
                          projectId={projectId}
                          environment={destinationEnvironmentSlug}
                          value={destinationPath}
                          disabled={isSubmitting}
                          onChange={setDestinationPath}
                        />
                      </Field>
                    </div>
                    {hasDestinationConflicts && (
                      <p className="text-xs text-muted" aria-live="polite">
                        {shouldOverwrite
                          ? "目标位置中现有的键将被覆盖。"
                          : "选择复制时覆盖还是跳过冲突的密钥。"}
                      </p>
                    )}
                  </div>
                  <div className="min-h-0 min-w-0 flex-1">{destinationContent}</div>
                </section>
              </div>

              <p className="text-xs text-muted">
                所选共享密钥和文件夹将直接复制到{" "}
                <span className="font-mono text-foreground">{normalizedDestinationPath}</span>，包括空文件夹。托管密钥、动态密钥和导入的密钥不包含在内。
              </p>

              <SecretSyncMoveWarning
                warning={secretSyncWarning}
                projectId={projectId}
                noun={selectedFolderPaths.length ? "items" : "secrets"}
                verb="copied"
              />
            </div>

            <SheetFooter className="flex-wrap items-center border-t">
              <div className="mr-auto flex min-w-0 flex-wrap items-center gap-3">
                <CopySecretsProperties
                  attributes={attributes}
                  onChange={setAttributes}
                  isDisabled={isSubmitting}
                />
                <div className="flex items-center gap-2">
                  <Toggle
                    id="copy-secrets-overwrite"
                    variant="danger"
                    checked={shouldOverwrite}
                    disabled={isSubmitting}
                    onCheckedChange={setShouldOverwrite}
                  />
                  <Label htmlFor="copy-secrets-overwrite">覆盖现有密钥</Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="rounded-sm text-muted focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label="关于覆盖现有密钥"
                      >
                        <InfoIcon className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      覆盖匹配的目标键，包括受您的访问权限隐藏的键。
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                isDisabled={isSubmitting}
                onClick={() => closeSheet(false)}
              >
                取消
              </Button>
              <Tooltip open={disabledReason ? undefined : false}>
                <TooltipTrigger asChild>
                  <span className="inline-flex" aria-label={disabledReason}>
                    <Button
                      type="button"
                      onClick={handleSubmit}
                      variant="project"
                      isDisabled={Boolean(disabledReason)}
                      isPending={isSubmitting}
                    >
                      <ClipboardCopyIcon /> 复制{" "}
                      {selectedFolderPaths.length ? `${selectedItemCount} 项` : selectionLabel}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{disabledReason}</TooltipContent>
              </Tooltip>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <SecretConflictsDialog
        isOpen={isConflictDialogOpen}
        onOpenChange={setIsConflictDialogOpen}
        conflicts={conflictingSecrets.map(
          ({ sourceSecretId, name, destinationPath: location }) => ({
            id: sourceSecretId,
            name,
            location
          })
        )}
        description="目标位置已存在这些密钥。请选择覆盖它们，或仅复制无冲突的密钥。"
        onResolve={handleConflictResolution}
      />
    </>
  );
};

// Mount a fresh session for each entry point; don't synchronize invocation and selection in competing effects.
export const CopySecretsSheet = ({ invocation, isOpen, ...props }: Props) =>
  invocation && isOpen ? (
    <CopySecretsSession
      key={JSON.stringify(invocation)}
      {...props}
      invocation={invocation}
      isOpen={isOpen}
    />
  ) : null;

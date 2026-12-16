import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  FolderIcon,
  KeyIcon,
  LayersIcon,
  Loader2Icon,
  LockIcon
} from "lucide-react";

import { CollapsedRowsFooter } from "@app/components/secrets/CollapsedRowsFooter";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useEnableSecretBlindIndex } from "@app/hooks/api/projects";
import {
  secretInsightsKeys,
  useGetSecretBlindIndexStatus,
  useGetSecretsDuplication
} from "@app/hooks/api/secretInsights";
import { useCollapsedRows } from "@app/hooks/useCollapsedRows";

const overviewRoute =
  "/organizations/$orgId/projects/secret-management/$projectId/overview" as const;

export const DuplicatedSecretsCard = () => {
  const { projectId } = useProject();
  const { orgId } = useParams({ strict: false });
  const queryClient = useQueryClient();
  const [migrationTriggered, setMigrationTriggered] = useState(false);

  const enableBlindIndex = useEnableSecretBlindIndex();

  const { data, isPending } = useGetSecretsDuplication({ projectId }, { enabled: !!projectId });

  const [open, setOpen] = useState<string[]>([]);
  const groups = useMemo(
    () =>
      (data?.groups ?? []).map((group, groupIdx) => ({
        ...group,
        value: `group-${String(groupIdx)}`
      })),
    [data?.groups]
  );
  const { rows, paged, canShowMore, canShowFewer, showMore, showFewer } = useCollapsedRows(groups, {
    isKept: (group) => open.includes(group.value)
  });
  const secretBlindIndexEnabled = data?.secretBlindIndexEnabled ?? true;

  const shouldPollStatus = !!projectId && !isPending && !secretBlindIndexEnabled;

  const { data: statusData } = useGetSecretBlindIndexStatus(
    { projectId },
    {
      enabled: shouldPollStatus,
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        if (status === "completed" || status === "failed" || status === "not-found") return false;
        return 2000;
      }
    }
  );

  const migrationStatus = statusData?.status;

  useEffect(() => {
    if (migrationStatus === "pending") {
      setMigrationTriggered(true);
    }
  }, [migrationStatus]);

  useEffect(() => {
    if (statusData?.status === "completed" && migrationTriggered) {
      queryClient.invalidateQueries({
        queryKey: secretInsightsKeys.secretsDuplication({ projectId })
      });
    }
  }, [statusData?.status, migrationTriggered, projectId, queryClient]);

  useEffect(() => {
    if (migrationTriggered && secretBlindIndexEnabled) {
      setMigrationTriggered(false);
    }
  }, [migrationTriggered, secretBlindIndexEnabled]);

  const handleEnableClick = () => {
    setMigrationTriggered(true);
    enableBlindIndex.mutate(
      { projectId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: secretInsightsKeys.blindIndexStatus({ projectId })
          });
        }
      }
    );
  };

  const handleRetryClick = () => {
    setMigrationTriggered(true);
    enableBlindIndex.reset();
    enableBlindIndex.mutate(
      { projectId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: secretInsightsKeys.blindIndexStatus({ projectId })
          });
        }
      }
    );
  };

  const remainingMinutes =
    data?.remainingTtl != null && data.remainingTtl >= 0
      ? Math.max(1, Math.ceil(data.remainingTtl / 60))
      : null;

  const isMigrationRunning = migrationTriggered && migrationStatus !== "failed";
  const isMigrationFailed = migrationStatus === "failed" && !enableBlindIndex.isPending;
  const showEnableButton = !secretBlindIndexEnabled && !isMigrationRunning && !isMigrationFailed;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          重复的密钥
          {remainingMinutes != null && (
            <Badge variant="neutral" className="ml-2 font-normal">
              更新于 {remainingMinutes} {remainingMinutes === 1 ? "分钟" : "分钟"}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          <span>检测跨环境和路径共享相同值的密钥</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && <Skeleton className="h-[280px] w-full" />}
        {!isPending && showEnableButton && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未启用密钥重复检测</EmptyTitle>
              <EmptyDescription>启用检测即可开始使用。</EmptyDescription>
              <EmptyContent>
                <Button variant="project" size="xs" onClick={handleEnableClick}>
                  启用检测
                </Button>
              </EmptyContent>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && isMigrationRunning && (
          <div className="flex h-[200px] flex-col items-center justify-center gap-3">
            <Loader2Icon className="size-6 animate-spin text-project" />
            <p className="text-sm text-muted">
              正在为重复项检测索引密钥，这可能需要一点时间...
            </p>
          </div>
        )}
        {!isPending && isMigrationFailed && (
          <div className="flex h-[200px] flex-col items-center justify-center gap-3">
            <AlertTriangleIcon className="size-6 text-danger" />
            <p className="text-sm text-danger">
              索引密钥失败： {statusData?.message ?? "未知错误"}
            </p>
            <Button variant="outline" onClick={handleRetryClick}>
              重试
            </Button>
          </div>
        )}
        {!isPending && secretBlindIndexEnabled && groups.length === 0 && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未找到重复密钥</EmptyTitle>
              <EmptyDescription>
                所有环境和路径中的密钥均具有唯一值。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && secretBlindIndexEnabled && groups.length > 0 && (
          <Accordion type="multiple" value={open} onValueChange={setOpen}>
            {rows.map((group) => {
              const locationCount = new Set(
                group.secrets.map((s) => `${s.environment.slug}:${s.secretPath}`)
              ).size;

              return (
                <AccordionItem key={group.value} value={group.value}>
                  <AccordionTrigger>
                    <div className="flex flex-1 items-center justify-between">
                      <div className="flex items-center gap-2">
                        <LockIcon className="size-3.5 text-muted" />
                        <span className="text-sm text-foreground">
                          <span className="font-medium">{group.secrets.length} 密钥</span> 共享相同的值
                        </span>
                      </div>
                      <Badge variant="neutral" className="flex items-center gap-1.5 font-normal">
                        <LayersIcon className="size-3" />
                        {locationCount} {locationCount === 1 ? "位置" : "位置"}
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                    {group.secrets.length > 0 && (
                      <Table containerClassName="rounded-t-none overflow-x-hidden">
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[35%]">密钥</TableHead>
                            <TableHead className="w-[25%]">环境</TableHead>
                            <TableHead>路径</TableHead>
                            <TableHead variant="action" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.secrets.map((entry, idx) => (
                            <TableRow
                              key={`${entry.key}-${entry.environment.slug}-${entry.secretPath}-${String(idx)}`}
                              className="group/row"
                            >
                              <TableCell isTruncatable className="max-w-60">
                                <div className="flex items-center gap-2">
                                  <KeyIcon className="size-4 shrink-0 text-muted" />
                                  <span className="truncate font-mono">{entry.key}</span>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="info" isTruncatable className="max-w-full">
                                  <span>{entry.environment.name}</span>
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <FolderIcon className="size-3.5 shrink-0 text-folder" />
                                  <span className="truncate">{entry.secretPath}</span>
                                </div>
                              </TableCell>
                              <TableCell variant="action">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <IconButton
                                        asChild
                                        variant="ghost"
                                        size="sm"
                                        className="opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100"
                                      >
                                        <Link
                                          to={overviewRoute}
                                          params={{ orgId: orgId as string, projectId }}
                                          search={{
                                            secretPath: entry.secretPath,
                                            environments: [entry.environment.slug]
                                          }}
                                          aria-label="前往密钥"
                                        >
                                          <ArrowRightIcon className="size-3.5" />
                                        </Link>
                                      </IconButton>
                                    </TooltipTrigger>
                                    <TooltipContent>前往密钥文件夹</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </CardContent>
      {!isPending && secretBlindIndexEnabled && paged && (
        <CollapsedRowsFooter
          onShowMore={canShowMore ? showMore : undefined}
          onShowFewer={canShowFewer ? showFewer : undefined}
        />
      )}
    </Card>
  );
};

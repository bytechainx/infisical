import { useRef, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowButton } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { StatCard, StatGroup } from "@infisical/cipher/ui/stat-card";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { EmptyValue } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Link, useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  formatInfraBytes,
  formatInfraRelativeTime,
  INFRA_STATE_IMPORT_COPY,
  INFRA_STATE_MAX_BYTES,
  InfraStateBackendType,
  type TInfraOutput,
  type TInfraResource,
  type TInfraStateVersion,
  getInfraResourceListNotice
} from "@app/hooks/api/infraManager";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { useGo, v4Path } from "../../links";
import { InfraLoadError } from "../resources/load-error";
import { attempt, infraHref } from "../resources/shared";

const route = v4Path("/organizations/$orgId/projects/infra-management/$projectId/state");

const LockDialog = ({
  onLock,
  onOpenChange
}: {
  onLock: (reason: string) => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>锁定状态</DialogTitle>
        </DialogHeader>
        <form
          id="infra-lock-state"
          onSubmit={(event) => {
            event.preventDefault();
            onLock(reason.trim());
          }}
        >
          <Field
            label="原因"
            optional
            description="在您将其解锁之前，会阻止更改状态的运行。"
          >
            <Input
              value={reason}
              maxLength={255}
              placeholder="手动状态修复"
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="infra-lock-state" icon="lock">
            锁定状态
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const outputBadges = (output: TInfraOutput) =>
  output.sensitive ? <Badge tone="warn">敏感</Badge> : null;

const versionBadges = (currentId?: string) => (version: TInfraStateVersion) =>
  version.id === currentId ? <Badge tone="ok">当前</Badge> : null;

export const InfraStatePage = () => {
  const { orgId, projectId } = useParams({ from: route });
  const go = useGo();
  const { useInfraProject, actions } = useV4Adapter("infraManager");
  const infraProject = useInfraProject(projectId);
  const { resources, outputs, stateVersions, settings } = infraProject;
  const resourceCount = infraProject.resourceCount ?? resources.length;
  const resourceListNotice = getInfraResourceListNotice(infraProject);
  const { user } = useV4Session();
  const actor = user.name || user.email;
  const [tab, setTab] = useState("resources");
  const [search, setSearch] = useState("");
  const [locking, setLocking] = useState(false);
  const [forcing, setForcing] = useState(false);
  const [viewing, setViewing] = useState<TInfraResource>();
  const current = stateVersions[0];
  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [overwriteFile, setOverwriteFile] = useState<File>();
  const importState = async (file: File) => {
    setImporting(true);
    await attempt(
      actions.importState(projectId, file, actor),
      INFRA_STATE_IMPORT_COPY.success,
      INFRA_STATE_IMPORT_COPY.failure
    );
    setImporting(false);
  };
  const pickFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > INFRA_STATE_MAX_BYTES) {
      failed(INFRA_STATE_IMPORT_COPY.failure, new Error(INFRA_STATE_IMPORT_COPY.tooLarge));
      return;
    }
    // Until the versions have loaded, an existing state can't be ruled out, so the import is confirmed as a replacement.
    if (current || infraProject.isPending || infraProject.loadError) setOverwriteFile(file);
    else importState(file);
  };
  const lockAction = settings.lock ? (
    <Button
      variant="outline"
      icon="lock"
      onClick={() => {
        if (settings.lock?.heldBy === "run" || settings.lock?.heldBy === "member") {
          setForcing(true);
          return;
        }
        attempt(
          actions.unlock(projectId, { force: false }),
          "State unlocked",
          "Couldn't unlock state"
        );
      }}
    >
      解锁状态
    </Button>
  ) : (
    <Button variant="outline" icon="lock" onClick={() => setLocking(true)}>
      锁定状态
    </Button>
  );
  const term = search.trim().toLowerCase();
  const visibleResources = resources.filter(
    (resource) =>
      !term ||
      [resource.address, resource.type, resource.module].join(" ").toLowerCase().includes(term)
  );

  const resourceColumns: DataTableColumn<TInfraResource>[] = [
    {
      id: "address",
      header: "地址",
      primary: true,
      grow: true,
      mono: true,
      minWidth: 280,
      text: (resource) => resource.address,
      render: (resource) => (
        <RowButton onClick={() => setViewing(resource)}>{resource.address}</RowButton>
      )
    },
    { id: "type", header: "类型", mono: true, width: 240, text: (resource) => resource.type },
    { id: "module", header: "模块", mono: true, width: 200, text: (resource) => resource.module },
    { id: "provider", header: "提供商", width: 120, text: (resource) => resource.provider },
    {
      id: "updated",
      header: "已更新",
      width: 120,
      text: (resource) => formatInfraRelativeTime(resource.updatedAt)
    }
  ];

  const outputColumns: DataTableColumn<TInfraOutput>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      // v4-check-ignore mono-named-entity -- a Terraform output name is an identifier referenced in code
      mono: true,
      width: 280,
      text: (output) => output.name,
      badges: outputBadges
    },
    { id: "type", header: "类型", mono: true, width: 120, text: (output) => output.type },
    {
      id: "value",
      header: "值",
      grow: true,
      minWidth: 320,
      // v4-check-ignore mono-named-entity -- a Terraform output value, copied verbatim into other configuration
      mono: true,
      // The API never returns a sensitive output's value, so there is nothing to reveal.
      text: (output) => (output.sensitive ? "Hidden" : output.value)
    }
  ];

  const versionColumns: DataTableColumn<TInfraStateVersion>[] = [
    {
      id: "created",
      header: "已创建",
      primary: true,
      width: 160,
      text: (version) => formatInfraRelativeTime(version.createdAt),
      badges: versionBadges(current?.id)
    },
    { id: "by", header: "创建者", grow: true, text: (version) => version.createdBy },
    {
      id: "run",
      header: "运行",
      mono: true,
      width: 200,
      text: (version) => version.runId ?? "-",
      render: (version) =>
        version.runId ? (
          <Link {...go.link(infraHref(orgId, projectId, `/runs/${version.runId}`))}>
            {version.runId}
          </Link>
        ) : (
          "-"
        )
    },
    {
      id: "resources",
      header: "资源",
      width: 120,
      text: (version) => String(version.resourceCount)
    },
    {
      id: "size",
      header: "大小",
      width: 120,
      text: (version) => formatInfraBytes(version.sizeBytes)
    }
  ];

  return (
    <TooltipProvider>
      <PageTitle title="状态" />
      <Stack gap={24}>
        <PageHeader
          title="状态"
          description="此项目管理的资源、其输出以及所有已存储的状态版本。"
          actions={
            <>
              <input
                ref={fileInput}
                type="file"
                accept=".tfstate,.json,application/json"
                hidden
                aria-label="状态文件"
                onChange={(event) => {
                  pickFile(event.target.files?.[0]);
                  // eslint-disable-next-line no-param-reassign -- lets the same file be picked again
                  event.target.value = "";
                }}
              />
              <Button
                variant="outline"
                icon="upload"
                loading={importing}
                onClick={() => fileInput.current?.click()}
              >
                {INFRA_STATE_IMPORT_COPY.action}
              </Button>
              {lockAction}
            </>
          }
          tabs={
            <Tabs
              label="状态视图"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "resources", label: "资源", count: resourceCount },
                { value: "outputs", label: "输出", count: outputs.length },
                { value: "versions", label: "版本", count: stateVersions.length }
              ]}
            />
          }
        />
        <InfraLoadError message={infraProject.loadError} />
        {settings.lock && (
          <Alert tone="warn" title={`由 ${settings.lock.lockedBy} 锁定`}>
            {`${settings.lock.reason || "No reason given."} 已锁定 ${formatInfraRelativeTime(settings.lock.lockedAt)}。`}
          </Alert>
        )}
        <StatGroup>
          <StatCard
            label="最后更新"
            value={current ? formatInfraRelativeTime(current.createdAt) : <EmptyValue />}
            note={current ? `By ${current.createdBy}` : undefined}
          />
          <StatCard label="资源" value={resourceCount} />
          <StatCard
            label="大小"
            value={current ? formatInfraBytes(current.sizeBytes) : <EmptyValue />}
          />
          <StatCard
            label="存储位置"
            value={
              settings.stateBackend.type === InfraStateBackendType.Managed ? "Infisical" : "Your S3"
            }
            note={
              settings.stateBackend.type === InfraStateBackendType.S3
                ? settings.stateBackend.bucket
                : "Encrypted at rest"
            }
          />
        </StatGroup>
        {tab === "resources" && (
          <>
            {resourceListNotice && <Alert tone="info">{resourceListNotice}</Alert>}
            <FilterBar
              label="资源筛选条件"
              searchValue={search}
              search={
                <Input
                  icon="search"
                  aria-label="搜索资源"
                  placeholder="按地址、类型或模块搜索..."
                  slashShortcut
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              }
            />
            <DataTable
              label="资源"
              rows={visibleResources}
              columns={resourceColumns}
              getRowId={(resource) => resource.address}
              rowLabel={(resource) => resource.address}
              stackBelow={720}
              empty={
                term ? (
                  <NoResultsState onClear={() => setSearch("")} />
                ) : (
                  <EmptyState
                    icon="layers"
                    title="暂无资源"
                    description="首次应用后，资源将显示在此处。"
                  />
                )
              }
            />
          </>
        )}
        {tab === "outputs" && (
          <DataTable
            label="输出"
            rows={outputs}
            columns={outputColumns}
            getRowId={(output) => output.name}
            rowLabel={(output) => output.name}
            stackBelow={720}
            rowActions={{
              inline: [
                {
                  label: "复制值",
                  icon: "copy",
                  disabledReason: (output) =>
                    output.sensitive
                      ? "A sensitive output's value is only in the raw state"
                      : undefined,
                  onSelect: (output) => {
                    navigator.clipboard
                      .writeText(output.value)
                      .then(() => saved(`Copied ${output.name}`))
                      .catch(() => failed("Couldn't copy the value"));
                  }
                }
              ]
            }}
            empty={
              <EmptyState
                icon="braces"
                title="无输出"
                description="在您的配置中声明的输出值将显示在此处。"
              />
            }
          />
        )}
        {tab === "versions" && (
          <DataTable
            label="状态版本"
            rows={stateVersions}
            columns={versionColumns}
            getRowId={(version) => version.id}
            rowLabel={(version) => `Version from ${formatInfraRelativeTime(version.createdAt)}`}
            stackBelow={720}
            empty={
              <EmptyState
                icon="history"
                title="暂无状态版本"
                description="每次应用都会存储一个新版本。如需迁移已在别处管理的项目，请导入其状态文件。"
              />
            }
          />
        )}
        {tab === "versions" && infraProject.hasMoreStateVersions && (
          <Button
            variant="outline"
            loading={infraProject.isLoadingMoreStateVersions}
            onClick={infraProject.loadMoreStateVersions}
          >
            加载更早的版本
          </Button>
        )}
      </Stack>
      {locking && (
        <LockDialog
          onOpenChange={setLocking}
          onLock={(reason) => {
            attempt(actions.lock(projectId, actor, reason), "State locked", "Couldn't lock state");
            setLocking(false);
          }}
        />
      )}
      <AlertDialog
        open={Boolean(overwriteFile)}
        onOpenChange={(open) => !open && setOverwriteFile(undefined)}
      >
        <AlertDialogContent tone="danger" icon="upload" confirmText="导入">
          <AlertDialogHeader>
            <AlertDialogTitle>{INFRA_STATE_IMPORT_COPY.overwriteTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {INFRA_STATE_IMPORT_COPY.overwriteDescription(overwriteFile?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (overwriteFile) importState(overwriteFile);
                setOverwriteFile(undefined);
              }}
            >
              {INFRA_STATE_IMPORT_COPY.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={forcing} onOpenChange={setForcing}>
        <AlertDialogContent tone="danger" confirmText="解锁">
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要强制解锁被 ${settings.lock?.lockedBy ?? ""} 锁定的状态吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              {settings.lock?.heldBy === "run"
                ? "当前有一次运行持有此锁。强制解锁将使该运行以失败告终，且其已启动的 apply 操作可能会遗留状态中未记录的资源。"
                : "其他成员持有此锁。强制解锁将允许运行在锁定的操作完成前重新启动。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                attempt(
                  actions.unlock(projectId, { force: true }),
                  "State unlocked",
                  "Couldn't force unlock state"
                );
                setForcing(false);
              }}
            >
              强制解锁
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Sheet open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(undefined)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{viewing?.name}</SheetTitle>
            <SheetDescription>{viewing?.address}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            {viewing && (
              <DataList
                variant="props"
                density="compact"
                items={[
                  ["Type", viewing.type],
                  ["Provider", viewing.provider],
                  ["Module", viewing.module],
                  ["Updated", formatInfraRelativeTime(viewing.updatedAt)],
                  ...Object.entries(viewing.attributes).map(([key, value]) => [key, value] as const)
                ]}
              />
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
};

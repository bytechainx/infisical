import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { DatabaseIcon, LockIcon, SearchIcon, UnlockIcon, UploadIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  CopyButton,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldContent,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  PageHeader,
  RowLink,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useOrganization, useProject, useUser } from "@app/context";
import {
  formatInfraBytes,
  formatInfraRelativeTime,
  INFRA_STATE_IMPORT_COPY,
  INFRA_STATE_MAX_BYTES,
  infraManagerActions,
  InfraStateBackendType,
  TInfraResource,
  useInfraProject,
  getInfraResourceListNotice
} from "@app/hooks/api/infraManager";
import { ProjectType } from "@app/hooks/api/projects/types";

import { InfraLoadError } from "../components/InfraLoadError";
import { runInfraAction } from "../components/runInfraAction";

const LockDialog = ({
  isOpen,
  onOpenChange
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) => {
  const { projectId } = useProject();
  const { user } = useUser();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm({ defaultValues: { reason: "" } });
  const close = () => {
    if (isSubmitting) return;
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-lg">
        <form
          className="flex flex-col gap-6"
          onSubmit={handleSubmit(async ({ reason }) => {
            const isLocked = await runInfraAction(
              infraManagerActions.lock(projectId, user.email ?? user.username, reason.trim()),
              "State locked",
              "Couldn't lock state"
            );
            if (!isLocked) return;
            reset();
            onOpenChange(false);
          })}
        >
          <DialogHeader>
            <DialogTitle>锁定状态</DialogTitle>
            <DialogDescription>
              状态锁定时，任何运行均无法执行 plan 或 apply。任何拥有此项目编辑权限的用户均可将其解锁。
            </DialogDescription>
          </DialogHeader>
          <Controller
            control={control}
            name="reason"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="infra-lock-reason">原因（可选）</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    id="infra-lock-reason"
                    placeholder="手动迁移数据库"
                    autoComplete="off"
                  />
                </FieldContent>
              </Field>
            )}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              取消
            </Button>
            <Button type="submit" variant="project">
              锁定状态
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const ResourceSheet = ({
  resource,
  onClose
}: {
  resource: TInfraResource | null;
  onClose: () => void;
}) => (
  <Sheet open={Boolean(resource)} onOpenChange={(open) => !open && onClose()}>
    <SheetContent>
      <SheetHeader>
        <SheetTitle className="font-mono text-base">{resource?.address}</SheetTitle>
        <SheetDescription>{resource?.provider}</SheetDescription>
      </SheetHeader>
      {resource && (
        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          <DetailGroup className="grid grid-cols-2 gap-4">
            <Detail>
              <DetailLabel>类型</DetailLabel>
              <DetailValue>{resource.type}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>模块</DetailLabel>
              <DetailValue>{resource.module}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>上次更改</DetailLabel>
              <DetailValue>{formatInfraRelativeTime(resource.updatedAt)}</DetailValue>
            </Detail>
          </DetailGroup>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>属性</TableHead>
                <TableHead>值</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(resource.attributes).map(([key, value]) => (
                <TableRow key={key}>
                  <TableCell className="font-mono text-xs">{key}</TableCell>
                  <TableCell className="font-mono text-xs break-all whitespace-normal">
                    {value}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SheetContent>
  </Sheet>
);

export const InfraStatePage = () => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const { user } = useUser();
  const fileInput = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [overwriteFile, setOverwriteFile] = useState<File | null>(null);
  const infraProject = useInfraProject(projectId);
  const { resources, outputs, stateVersions, settings } = infraProject;
  const resourceCount = infraProject.resourceCount ?? resources.length;
  const resourceListNotice = getInfraResourceListNotice(infraProject);
  const [search, setSearch] = useState("");
  const [isLockOpen, setIsLockOpen] = useState(false);
  const [resource, setResource] = useState<TInfraResource | null>(null);
  const [isForceUnlockOpen, setIsForceUnlockOpen] = useState(false);

  const { lock, stateBackend } = settings;
  const unlock = () => {
    if (lock?.heldBy === "run" || lock?.heldBy === "member") {
      setIsForceUnlockOpen(true);
      return;
    }
    runInfraAction(
      infraManagerActions.unlock(projectId, { force: false }),
      "State unlocked",
      "Couldn't unlock state"
    );
  };
  const current = stateVersions[0];
  const importState = async (file: File) => {
    setIsImporting(true);
    await runInfraAction(
      infraManagerActions.importState(projectId, file, user.email ?? user.username),
      INFRA_STATE_IMPORT_COPY.success,
      INFRA_STATE_IMPORT_COPY.failure
    );
    setIsImporting(false);
  };
  const pickFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > INFRA_STATE_MAX_BYTES) {
      createNotification({
        title: INFRA_STATE_IMPORT_COPY.failure,
        text: INFRA_STATE_IMPORT_COPY.tooLarge,
        type: "error"
      });
      return;
    }
    // Until the versions have loaded, an existing state can't be ruled out, so the import is confirmed as a replacement.
    if (current || infraProject.isPending || infraProject.loadError) setOverwriteFile(file);
    else importState(file);
  };
  const term = search.trim().toLowerCase();
  const displayed = resources.filter((r) => !term || r.address.toLowerCase().includes(term));

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col gap-5">
      <PageTitle title="状态" />
      <PageHeader
        scope={ProjectType.InfraManager}
        icon={DatabaseIcon}
        title="状态"
        description="此项目管理的资源、其输出以及其状态的每个版本。"
      >
        <input
          ref={fileInput}
          type="file"
          accept=".tfstate,.json,application/json"
          className="hidden"
          aria-label="状态文件"
          onChange={(event) => {
            pickFile(event.target.files?.[0]);
            // eslint-disable-next-line no-param-reassign -- lets the same file be picked again
            event.target.value = "";
          }}
        />
        <Button
          variant="outline"
          isPending={isImporting}
          onClick={() => fileInput.current?.click()}
        >
          <UploadIcon />
          导入状态
        </Button>
        {lock ? (
          <Button variant="outline" onClick={unlock}>
            <UnlockIcon />
            解锁状态
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setIsLockOpen(true)}>
            <LockIcon />
            锁定状态
          </Button>
        )}
      </PageHeader>

      <InfraLoadError message={infraProject.loadError} />

      {lock && (
        <Alert variant="warning">
          <LockIcon />
          <AlertTitle>
            锁定者 {lock.lockedBy} {formatInfraRelativeTime(lock.lockedAt).toLowerCase()}
          </AlertTitle>
          <AlertDescription>
            <p>{lock.reason || "未提供原因。"} 解锁后才能开始运行。</p>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={unlock}>
                解锁
              </Button>
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent>
          <DetailGroup className="grid grid-cols-2 gap-x-8 gap-y-4 lg:grid-cols-4">
            <Detail>
              <DetailLabel>资源</DetailLabel>
              <DetailValue>{resourceCount}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>最后更新</DetailLabel>
              <DetailValue>{formatInfraRelativeTime(current?.createdAt ?? null)}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>存储位置</DetailLabel>
              <DetailValue>
                {stateBackend.type === InfraStateBackendType.S3
                  ? `s3://${stateBackend.bucket}/${stateBackend.keyPrefix}`
                  : "Infisical"}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>锁定</DetailLabel>
              <DetailValue>
                <Badge variant={lock ? "warning" : "success"}>{lock ? "已锁定" : "已解锁"}</Badge>
              </DetailValue>
            </Detail>
          </DetailGroup>
        </CardContent>
      </Card>

      <Tabs defaultValue="resources">
        <TabsList>
          <TabsTrigger value="resources">资源</TabsTrigger>
          <TabsTrigger value="outputs">输出</TabsTrigger>
          <TabsTrigger value="versions">版本</TabsTrigger>
        </TabsList>

        <TabsContent value="resources">
          <Card>
            <CardHeader>
              <CardTitle>资源</CardTitle>
              <CardDescription>当前状态下记录的所有内容。</CardDescription>
            </CardHeader>
            {resourceListNotice && (
              <CardContent>
                <Alert variant="info">
                  <AlertDescription>{resourceListNotice}</AlertDescription>
                </Alert>
              </CardContent>
            )}
            {resources.length > 0 && (
              <CardContent>
                <InputGroup>
                  <InputGroupAddon>
                    <SearchIcon />
                  </InputGroupAddon>
                  <InputGroupInput
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="按地址搜索资源..."
                  />
                </InputGroup>
              </CardContent>
            )}
            {displayed.length === 0 ? (
              <CardContent>
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>
                      {resources.length ? "没有符合您搜索条件的资源" : "暂无资源"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {resources.length
                        ? "试试其他搜索词。"
                        : "首次应用后，资源将显示在此处。"}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/2">地址</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>模块</TableHead>
                    <TableHead>上次更改</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayed.map((item) => (
                    <TableRow
                      key={item.address}
                      className="cursor-pointer"
                      onClick={() => setResource(item)}
                    >
                      <TableCell className="font-mono text-sm">{item.address}</TableCell>
                      <TableCell>{item.type}</TableCell>
                      <TableCell className="text-muted">{item.module}</TableCell>
                      <TableCell className="text-sm text-muted">
                        {formatInfraRelativeTime(item.updatedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="outputs">
          <Card>
            <CardHeader>
              <CardTitle>输出</CardTitle>
              <CardDescription>
                您的配置导出的值。敏感值仅存在于原始状态中。
              </CardDescription>
            </CardHeader>
            {outputs.length === 0 ? (
              <CardContent>
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>无输出</EmptyTitle>
                    <EmptyDescription>
                      执行 apply 后，配置中声明的输出将显示在此处。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/4">名称</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead className="w-1/2">值</TableHead>
                    <TableHead variant="action" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outputs.map((output) => (
                    <TableRow key={output.name}>
                      <TableCell className="font-mono text-sm">
                        <span className="flex items-center gap-2">
                          {output.name}
                          {output.sensitive && <Badge variant="neutral">敏感</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted">{output.type}</TableCell>
                      <TableCell className="font-mono text-xs break-all whitespace-normal">
                        {output.sensitive ? (
                          <span className="text-muted">已隐藏</span>
                        ) : (
                          output.value
                        )}
                      </TableCell>
                      <TableCell variant="action">
                        {!output.sensitive && (
                          <CopyButton value={output.value} ariaLabel={`Copy ${output.name}`} />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="versions">
          <Card>
            <CardHeader>
              <CardTitle>状态版本</CardTitle>
              <CardDescription>
                每次应用或导入都会写入一个新版本。早期版本将被保留。
              </CardDescription>
            </CardHeader>
            {stateVersions.length === 0 ? (
              <CardContent>
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>暂无状态</EmptyTitle>
                    <EmptyDescription>
                      首次应用将写入第一个版本。如需纳管已在其他地方管理的项目，请导入其状态文件。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>已创建</TableHead>
                    <TableHead>创建者</TableHead>
                    <TableHead>运行</TableHead>
                    <TableHead>资源</TableHead>
                    <TableHead>大小</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stateVersions.map((version, index) => (
                    <TableRow key={version.id} linked={Boolean(version.runId)}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          {formatInfraRelativeTime(version.createdAt)}
                          {index === 0 && <Badge variant="success">当前</Badge>}
                        </span>
                      </TableCell>
                      <TableCell>{version.createdBy}</TableCell>
                      <TableCell>
                        {version.runId ? (
                          <RowLink
                            to="/organizations/$orgId/projects/infra-management/$projectId/runs/$runId"
                            params={{ orgId: currentOrg.id, projectId, runId: version.runId }}
                            className="font-mono text-xs underline"
                          >
                            {version.runId}
                          </RowLink>
                        ) : (
                          <span className="text-sm text-muted">-</span>
                        )}
                      </TableCell>
                      <TableCell>{version.resourceCount}</TableCell>
                      <TableCell>{formatInfraBytes(version.sizeBytes)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {infraProject.hasMoreStateVersions && (
              <CardContent>
                <Button
                  variant="outline"
                  isPending={infraProject.isLoadingMoreStateVersions}
                  onClick={infraProject.loadMoreStateVersions}
                >
                  加载更早的版本
                </Button>
              </CardContent>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <LockDialog isOpen={isLockOpen} onOpenChange={setIsLockOpen} />
      <ResourceSheet resource={resource} onClose={() => setResource(null)} />
      <ConfirmationAlertDialog
        isOpen={Boolean(overwriteFile)}
        onOpenChange={(open) => !open && setOverwriteFile(null)}
        title={INFRA_STATE_IMPORT_COPY.overwriteTitle}
        description={INFRA_STATE_IMPORT_COPY.overwriteDescription(overwriteFile?.name ?? "")}
        confirmKey="import"
        confirmLabel="Import State"
        confirmVariant="danger"
        onConfirm={() => {
          if (overwriteFile) importState(overwriteFile);
          setOverwriteFile(null);
        }}
      />
      <ConfirmationAlertDialog
        isOpen={isForceUnlockOpen}
        onOpenChange={setIsForceUnlockOpen}
        title={`强制解锁被 ${lock?.lockedBy ?? ""} 锁定的状态`}
        description={
          lock?.heldBy === "run"
            ? "当前有一次运行持有此锁。强制解锁将使该运行以失败告终，且其已启动的 apply 操作可能会遗留状态中未记录的资源。"
            : "其他成员持有此锁。强制解锁将允许运行在锁定的操作完成前重新启动。"
        }
        confirmKey="unlock"
        confirmLabel="Force Unlock"
        confirmVariant="danger"
        onConfirm={() => {
          runInfraAction(
            infraManagerActions.unlock(projectId, { force: true }),
            "State unlocked",
            "Couldn't force unlock state"
          );
          setIsForceUnlockOpen(false);
        }}
      />
    </div>
  );
};

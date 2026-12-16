import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon
} from "lucide-react";

import { HsmConnectorsUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useProject, useSubscription } from "@app/context";
import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { getInstancePinningLink } from "@app/helpers/project";
import { useTimedReset } from "@app/hooks";
import { useListGatewayPools } from "@app/hooks/api/gateway-pools";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";
import {
  THsmConnector,
  useListHsmConnectors,
  useTestHsmConnector
} from "@app/hooks/api/hsmConnectors";
import { PkiDocsUrls } from "@app/pages/cert-manager/pki-docs-urls";

import { CreateHsmConnectorWizard } from "./CreateHsmConnectorWizard";
import { DeleteHsmConnectorDialog } from "./DeleteHsmConnectorDialog";
import { EditHsmConnectorSheet } from "./EditHsmConnectorSheet";

export const HsmConnectorsTab = () => {
  const { orgId } = useParams({ strict: false });
  const { currentProject } = useProject();
  const projectId = currentProject.id;
  const { subscription } = useSubscription();
  const isLicensed = Boolean(subscription?.hsm);
  const [addOpen, setAddOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<THsmConnector | null>(null);
  const [deleting, setDeleting] = useState<THsmConnector | null>(null);
  const [search, setSearch] = useState("");
  const [copiedId, , setCopiedId] = useTimedReset<string>({ initialState: "" });
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const canOpenDetail = Boolean(orgId && projectId);

  const { data: connectors = [], isPending } = useListHsmConnectors({
    enabled: isLicensed
  });
  const testMutation = useTestHsmConnector();

  const { data: gateways = [] } = useQuery({ ...gatewaysQueryKeys.list(), enabled: isLicensed });
  const { data: pools = [] } = useListGatewayPools();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return connectors;
    return connectors.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slotLabel.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q)
    );
  }, [connectors, search]);

  if (!isLicensed) {
    return (
      <div>
        <div className="rounded-md border border-warning/30 bg-warning/5 p-8 text-center">
          <div className="mb-3 text-2xl">&#x1f6e1;&#xfe0f;</div>
          <h4 className="mb-2 text-lg font-normal text-foreground">企业版功能</h4>
          <p className="mx-auto mb-4 max-w-md text-sm text-label">
            HSM 连接器使 Infisical 能够使用由硬件安全模块 (HSM) 托管的密钥。所有加密操作均通过您的 HSM 路由。
          </p>
          <Button onClick={() => setUpgradeOpen(true)}>升级至企业版</Button>
        </div>
        <UpgradeGate
          paywallKey="cert-manager.hsm-connectors"
          isOpen={upgradeOpen}
          onOpenChange={setUpgradeOpen}
          intent={{
            ...HsmConnectorsUpgradeIntent,
            isEnterpriseFeature: false
          }}
        />
      </div>
    );
  }

  const reachedFromLabel = (c: THsmConnector) => {
    if (c.gatewayId) {
      const g = gateways.find((x) => x.id === c.gatewayId);
      return g?.name ?? c.gatewayId;
    }
    if (c.gatewayPoolId) {
      const p = pools.find((x) => x.id === c.gatewayPoolId);
      return p?.name ?? c.gatewayPoolId;
    }
    return "-";
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const result = await testMutation.mutateAsync({ connectorId: id });
      if (result.ok) {
        createNotification({
          type: "success",
          text: "HSM 连接器已验证。网关已连接至 HSM，且插槽在线。"
        });
      } else {
        const firstFailed = result.members.find((m) => !m.ok);
        createNotification({
          type: "error",
          text:
            firstFailed && !firstFailed.ok
              ? `验证失败（${firstFailed.errorCode}）：${firstFailed.errorMessage}`
              : "通过 HSM 验证失败。"
        });
      }
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "验证 HSM 连接器失败"
      });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          HSM 连接器
          <DocumentationLinkBadge href={PkiDocsUrls.settings.hsmConnectors} />
        </CardTitle>
        <CardDescription>将硬件安全模块连接到 Infisical。</CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionHsmConnectorActions.Create}
            a={ProjectPermissionSub.HsmConnectors}
          >
            {(isAllowed) => (
              <Button onClick={() => setAddOpen(true)} variant="project" isDisabled={!isAllowed}>
                <PlusIcon />
                添加 HSM 连接器
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex gap-2">
          <InputGroup className="flex-1">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="按名称搜索 HSM 连接器..."
            />
          </InputGroup>
        </div>
        {isPending ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            {filtered.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>名称</TableHead>
                    <TableHead>可达自</TableHead>
                    <TableHead>插槽</TableHead>
                    <TableHead>已创建</TableHead>
                    <TableHead className="w-[60px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id} className="hover:bg-surface-hover" linked={canOpenDetail}>
                      <TableCell>
                        <RowLink
                          {...getInstancePinningLink(
                            currentProject.orgId,
                            currentProject,
                            `hsm-connectors/${c.id}`
                          )!}
                          disabled={!canOpenDetail}
                        >
                          {c.name}
                        </RowLink>
                      </TableCell>
                      <TableCell>{reachedFromLabel(c)}</TableCell>
                      <TableCell>{c.slotLabel}</TableCell>
                      <TableCell>{format(new Date(c.createdAt), "MMM d, yyyy")}</TableCell>
                      <TableCell data-row-interactive className="cursor-default">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton aria-label="操作" variant="ghost">
                              <MoreHorizontalIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={async () => {
                                if (!(await copyToClipboardOrNotify(c.id))) return;
                                setCopiedId(c.id);
                              }}
                            >
                              {copiedId === c.id ? <CheckIcon /> : <CopyIcon />}
                              复制连接器 ID
                            </DropdownMenuItem>
                            <ProjectPermissionCan
                              I={ProjectPermissionHsmConnectorActions.Test}
                              a={ProjectPermissionSub.HsmConnectors}
                            >
                              {(isAllowed) => (
                                <DropdownMenuItem
                                  isDisabled={!isAllowed || testingId === c.id}
                                  onClick={() => handleTest(c.id)}
                                >
                                  <CheckCircle2Icon />
                                  {testingId === c.id ? "Verifying..." : "验证"}
                                </DropdownMenuItem>
                              )}
                            </ProjectPermissionCan>
                            <ProjectPermissionCan
                              I={ProjectPermissionHsmConnectorActions.Edit}
                              a={ProjectPermissionSub.HsmConnectors}
                            >
                              {(isAllowed) => (
                                <DropdownMenuItem
                                  isDisabled={!isAllowed}
                                  onClick={() => setEditing(c)}
                                >
                                  <PencilIcon />
                                  编辑详情
                                </DropdownMenuItem>
                              )}
                            </ProjectPermissionCan>
                            <ProjectPermissionCan
                              I={ProjectPermissionHsmConnectorActions.Delete}
                              a={ProjectPermissionSub.HsmConnectors}
                            >
                              {(isAllowed) => (
                                <DropdownMenuItem
                                  variant="danger"
                                  isDisabled={!isAllowed}
                                  onClick={() => setDeleting(c)}
                                >
                                  <Trash2Icon />
                                  删除连接器
                                </DropdownMenuItem>
                              )}
                            </ProjectPermissionCan>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {filtered.length === 0 && (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>暂无 HSM 连接器</EmptyTitle>
                  <EmptyDescription>
                    {search
                      ? "没有匹配搜索条件的 HSM 连接器。"
                      : "添加 HSM 连接器以在硬件安全模块上注册插槽。"}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </>
        )}
      </CardContent>
      <CreateHsmConnectorWizard isOpen={addOpen} onOpenChange={setAddOpen} />
      <EditHsmConnectorSheet connector={editing} onClose={() => setEditing(null)} />
      <DeleteHsmConnectorDialog connector={deleting} onClose={() => setDeleting(null)} />
    </Card>
  );
};

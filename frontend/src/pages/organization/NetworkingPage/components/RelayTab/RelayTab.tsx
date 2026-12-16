import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { formatRelative } from "date-fns";
import {
  CopyIcon,
  DoorClosedIcon,
  InfoIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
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
  EmptyHeader,
  EmptyMedia,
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
  TableHeadLabel,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import {
  OrgPermissionSubjects,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import { withPermission } from "@app/hoc";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useDeleteRelayById, useGetRelays } from "@app/hooks/api/relays";

import { HealthHoverCard, heartbeatText } from "../HealthHoverCard";
import { RelayDeployModal } from "./components/RelayDeployModal";

const RELAY_DOCS = "https://infisical.com/docs/documentation/platform/gateways/relay-deployment";

const RelayHealthStatus = ({
  heartbeat,
  isManaged
}: {
  heartbeat?: string;
  isManaged: boolean;
}) => {
  if (!heartbeat) {
    return (
      <HealthHoverCard
        variant="warning"
        label="未注册"
        meaning={
          isManaged
            ? "This relay hasn't connected to Infisical yet."
            : "This relay hasn't connected to Infisical yet. Run its deployment command on the relay host to register it."
        }
        docsHref={RELAY_DOCS}
      />
    );
  }

  const isHealthy = new Date(heartbeat).getTime() >= Date.now() - 60 * 60 * 1000;

  return (
    <HealthHoverCard
      variant={isHealthy ? "success" : "danger"}
      label={isHealthy ? "健康" : "不可达"}
      meaning={
        isHealthy
          ? "The relay sent a heartbeat in the last hour, so gateways can route through it."
          : "No heartbeat in the last hour, so gateways can't route through this relay. Check that it's running and its host is reachable."
      }
      heartbeats={[{ value: heartbeatText(heartbeat), healthy: isHealthy }]}
      docsHref={RELAY_DOCS}
    />
  );
};

export const RelayTab = withPermission(
  () => {
    const scopeVariant = useScopeVariant();
    const [search, setSearch] = useState("");
    const { data: relays, isPending: isRelaysLoading } = useGetRelays();
    const { currentOrg } = useOrganization();
    const orgId = currentOrg?.id || "";

    const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
      "deleteRelay",
      "deployRelay"
    ] as const);

    const action = useSearch({
      from: ROUTE_PATHS.Organization.NetworkingPage.id,
      select: (s) => s.action
    });

    const navigate = useNavigate({
      from: ROUTE_PATHS.Organization.NetworkingPage.path
    });

    useEffect(() => {
      if (action === "deploy-relay") {
        handlePopUpOpen("deployRelay");
        navigate({
          search: (prev) => ({ ...prev, action: undefined }),
          replace: true
        });
      }
    }, [action, handlePopUpOpen, navigate]);

    const deleteRelayById = useDeleteRelayById();

    const handleDeleteRelay = async () => {
      const data = popUp.deleteRelay.data as { id: string };
      try {
        await deleteRelayById.mutateAsync(data.id);
        handlePopUpToggle("deleteRelay", false);
        createNotification({
          type: "success",
          text: "中继删除成功"
        });
      } catch {
        createNotification({ type: "error", text: "删除中继失败" });
      }
    };

    const filteredRelays = relays?.filter((el) =>
      el.name.toLowerCase().includes(search.toLowerCase())
    );

    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            中继
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/gateways/relay-deployment" />
          </CardTitle>
          <CardDescription>从 Infisical 创建并管理网络中继</CardDescription>
          <CardAction>
            <Button variant={scopeVariant} onClick={() => handlePopUpOpen("deployRelay")}>
              <PlusIcon />
              创建中继
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <InputGroup className="mb-4">
            <InputGroupAddon align="inline-start">
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索中继..."
            />
          </InputGroup>
          {!isRelaysLoading && !filteredRelays?.length ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  {relays?.length ? <SearchIcon /> : <DoorClosedIcon />}
                </EmptyMedia>
                <EmptyTitle>
                  {relays?.length ? "没有符合您搜索条件的中继" : "尚未配置任何中继"}
                </EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <TableHeadLabel>名称</TableHeadLabel>
                  </TableHead>
                  <TableHead>
                    <TableHeadLabel>主机</TableHeadLabel>
                  </TableHead>
                  <TableHead>
                    <TableHeadLabel>已创建</TableHeadLabel>
                  </TableHead>
                  <TableHead>
                    <TableHeadLabel
                      trailing={
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoIcon className="size-3" />
                          </TooltipTrigger>
                          <TooltipContent>
                            最近一次已知的健康检查。每小时触发一次。
                          </TooltipContent>
                        </Tooltip>
                      }
                    >
                      健康检查
                    </TableHeadLabel>
                  </TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isRelaysLoading &&
                  ["first", "second", "third"].map((row) => (
                    <TableRow key={`relay-skeleton-${row}`}>
                      {["name", "address", "connected", "health", "actions"].map((cell) => (
                        <TableCell key={`relay-skeleton-${row}-${cell}`}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                {filteredRelays?.map((el) => (
                  <TableRow key={el.id} linked={Boolean(el.orgId)}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-2">
                        <RowLink
                          to="/organizations/$orgId/networking/relays/$relayId"
                          params={{ orgId, relayId: el.id }}
                          disabled={!el.orgId}
                          className="min-w-0 flex-1"
                        >
                          {el.name}
                        </RowLink>
                        {!el.orgId && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="neutral" className="shrink-0">
                                已管理
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>此中继由 Infisical 托管。</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{el.host}</TableCell>
                    <TableCell>{formatRelative(new Date(el.createdAt), new Date())}</TableCell>
                    <TableCell>
                      <RelayHealthStatus heartbeat={el.heartbeat} isManaged={!el.orgId} />
                    </TableCell>
                    <TableCell variant="action">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton aria-label="中继选项" variant="ghost" size="sm">
                            <MoreHorizontalIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => copyToClipboardOrNotify(el.id)}>
                            <CopyIcon />
                            复制 ID
                          </DropdownMenuItem>
                          <OrgPermissionCan
                            I={OrgRelayPermissionActions.DeleteRelays}
                            a={OrgPermissionSubjects.Relay}
                          >
                            {(isAllowed: boolean) => (
                              <DropdownMenuItem
                                isDisabled={!isAllowed || !el.orgId}
                                variant="danger"
                                onClick={() => handlePopUpOpen("deleteRelay", el)}
                              >
                                <TrashIcon />
                                删除中继
                              </DropdownMenuItem>
                            )}
                          </OrgPermissionCan>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <AlertDialog
            isPending={deleteRelayById.isPending}
            open={popUp.deleteRelay.isOpen}
            confirmationValue={(popUp.deleteRelay.data as { name?: string })?.name || "relay"}
            onOpenChange={(open) => handlePopUpToggle("deleteRelay", open)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>删除中继？</AlertDialogTitle>
                <AlertDialogDescription>
                  这将从您的组织中永久移除该中继。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogConfirmationField
                inputProps={{
                  placeholder: (popUp.deleteRelay.data as { name?: string })?.name || "relay"
                }}
              />
              <Alert variant="danger" appearance="borderless">
                <AlertDescription>删除此中继后无法撤销。</AlertDescription>
              </Alert>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  variant="danger"
                  onClick={(event) => {
                    event.preventDefault();
                    handleDeleteRelay();
                  }}
                >
                  删除中继
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <RelayDeployModal
            isOpen={popUp.deployRelay.isOpen}
            onOpenChange={(isOpen) => handlePopUpToggle("deployRelay", isOpen)}
          />
        </CardContent>
      </Card>
    );
  },
  {
    action: OrgRelayPermissionActions.ListRelays,
    subject: OrgPermissionSubjects.Relay,
    accessRestrictedMode: "dialog"
  }
);

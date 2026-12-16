import { useMemo, useState } from "react";
import { faEllipsisV, faHeartPulse, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useQuery } from "@tanstack/react-query";

import { createNotification } from "@app/components/notifications";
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
  Combobox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow
} from "@app/components/v3";
import {
  OrgGatewayPoolPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { usePopUp } from "@app/hooks";
import { useAddGatewayToPool, useRemoveGatewayFromPool } from "@app/hooks/api/gateway-pools";
import { TGatewayPool } from "@app/hooks/api/gateway-pools/types";
import { useTriggerGatewayV2Heartbeat } from "@app/hooks/api/gateways-v2";
import { isGatewayHealthy } from "@app/hooks/api/gateways-v2/utils";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";

import { PoolHealthBadge } from "./PoolHealthBadge";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  pool: TGatewayPool | null;
};

type GatewayOption = {
  label: string;
  value: string;
};

export const PoolDetailSheet = ({ isOpen, onOpenChange, pool }: Props) => {
  const { data: allGateways } = useQuery({
    ...gatewaysQueryKeys.list(),
    enabled: isOpen
  });
  const addGateway = useAddGatewayToPool();
  const removeGateway = useRemoveGatewayFromPool();
  const triggerHealthCheck = useTriggerGatewayV2Heartbeat();
  const [selectedGateways, setSelectedGateways] = useState<GatewayOption[]>([]);

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["removeGateway"] as const);

  const memberGateways = useMemo(
    () => allGateways?.filter((g) => pool?.memberGatewayIds.includes(g.id)) ?? [],
    [allGateways, pool?.memberGatewayIds]
  );

  const availableGateways = useMemo(
    () => allGateways?.filter((g) => !pool?.memberGatewayIds.includes(g.id)) ?? [],
    [allGateways, pool?.memberGatewayIds]
  );

  const gatewayOptions = useMemo(
    () => availableGateways.map((gateway) => ({ label: gateway.name, value: gateway.id })),
    [availableGateways]
  );

  const handleAdd = async () => {
    if (!pool || selectedGateways.length === 0) return;
    try {
      await Promise.all(
        selectedGateways.map(({ value: gatewayId }) =>
          addGateway.mutateAsync({ poolId: pool.id, gatewayId })
        )
      );
      createNotification({
        type: "success",
        text: `已将 ${selectedGateways.length} 个网关${selectedGateways.length === 1 ? "" : "s"}添加到池中`
      });
      setSelectedGateways([]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add gateways";
      createNotification({ type: "error", text: message });
    }
  };

  const handleRemove = async () => {
    if (!pool) return;
    const gwData = popUp.removeGateway.data as { id: string; name: string } | undefined;
    if (!gwData) return;
    try {
      await removeGateway.mutateAsync({ poolId: pool.id, gatewayId: gwData.id });
      handlePopUpToggle("removeGateway", false);
      createNotification({ type: "success", text: `已从池中移除“${gwData.name}”` });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to remove gateway";
      createNotification({ type: "error", text: message });
    }
  };

  const handleHealthCheck = async (gatewayId: string) => {
    try {
      await triggerHealthCheck.mutateAsync(gatewayId);
      createNotification({ type: "success", text: "健康检查成功" });
    } catch {
      createNotification({ type: "error", text: "健康检查失败 - 无法连接网关" });
    }
  };

  if (!pool) return null;

  const createdDate = new Date(pool.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
  });

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{pool.name}</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-7 rounded-md border border-border bg-container px-5 py-3">
            <div>
              <div className="text-xs text-accent">健康</div>
              <div className="mt-0.5 text-sm font-medium">
                <PoolHealthBadge pool={pool} />
              </div>
            </div>
            <div className="h-8 w-px bg-border" />
            <div>
              <div className="text-xs text-accent">网关总数</div>
              <div className="mt-0.5 text-sm font-medium text-foreground">{pool.memberCount}</div>
            </div>
            <div className="h-8 w-px bg-border" />
            <div>
              <div className="text-xs text-accent">已创建</div>
              <div className="mt-0.5 text-sm font-medium text-foreground">{createdDate}</div>
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-start justify-between gap-3">
              <h4 className="pt-2 text-sm font-normal text-foreground">成员网关</h4>
              <OrgPermissionCan
                I={OrgGatewayPoolPermissionActions.EditGatewayPools}
                a={OrgPermissionSubjects.GatewayPool}
              >
                {(isAllowed: boolean) => {
                  const isDisabled = !isAllowed || availableGateways.length === 0;
                  return (
                    <div className="flex min-w-0 items-start gap-2">
                      <div className="w-64">
                        <Combobox
                          multiple
                          value={selectedGateways}
                          onValueChange={setSelectedGateways}
                          options={gatewayOptions}
                          placeholder="选择网关..."
                          searchAriaLabel="Select gateways"
                          isDisabled={isDisabled || addGateway.isPending}
                          getOptionLabel={(option) => option.label}
                          getOptionValue={(option) => option.value}
                          getOptionKeywords={(option) => [option.value]}
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-0.5"
                        isDisabled={!isAllowed || selectedGateways.length === 0}
                        isPending={addGateway.isPending}
                        onClick={handleAdd}
                      >
                        添加
                      </Button>
                    </div>
                  );
                }}
              </OrgPermissionCan>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <TableHeadLabel>名称</TableHeadLabel>
                  </TableHead>
                  <TableHead>
                    <TableHeadLabel>状态</TableHeadLabel>
                  </TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {memberGateways.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-sm text-accent">
                      此池中暂无网关
                    </TableCell>
                  </TableRow>
                )}
                {memberGateways.map((gw) => {
                  const isOnline = isGatewayHealthy(gw);

                  return (
                    <TableRow key={gw.id}>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="min-w-0 flex-1 truncate">{gw.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={isOnline ? "success" : "danger"}>
                          {isOnline ? "健康" : "不可达"}
                        </Badge>
                      </TableCell>
                      <TableCell variant="action">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton
                              aria-label="网关选项"
                              variant="ghost"
                              size="sm"
                              className="p-1.5"
                            >
                              <FontAwesomeIcon icon={faEllipsisV} />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-[180px]">
                            <DropdownMenuItem onSelect={() => handleHealthCheck(gw.id)}>
                              <FontAwesomeIcon icon={faHeartPulse} />
                              触发健康检查
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="danger"
                              onSelect={() =>
                                handlePopUpOpen("removeGateway", { id: gw.id, name: gw.name })
                              }
                            >
                              <FontAwesomeIcon icon={faTrash} />
                              从池中移除
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        <AlertDialog
          isPending={removeGateway.isPending}
          open={popUp.removeGateway.isOpen}
          confirmationValue={(popUp.removeGateway.data as { name: string } | undefined)?.name}
          onOpenChange={(open) => handlePopUpToggle("removeGateway", open)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确定要从网关池中移除该网关吗？</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogConfirmationField
              inputProps={{
                placeholder: (popUp.removeGateway.data as { name: string } | undefined)?.name
              }}
            />
            <AlertDialogDescription asChild>
              <Alert variant="warning" appearance="borderless">
                <AlertDescription>
                  从网关池中移除此网关可能会中断流量。该网关不会被删除，之后可重新添加。
                </AlertDescription>
              </Alert>
            </AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                variant="danger"
                onClick={(event) => {
                  event.preventDefault();
                  handleRemove();
                }}
              >
                移除网关
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
};

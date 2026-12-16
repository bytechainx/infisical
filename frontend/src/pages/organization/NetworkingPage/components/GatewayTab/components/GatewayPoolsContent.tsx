import { useState } from "react";
import {
  DoorClosedIcon,
  ExternalLinkIcon,
  MoreHorizontalIcon,
  PencilIcon,
  SearchIcon,
  Settings2Icon,
  TrashIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow
} from "@app/components/v3";
import { useSubscription } from "@app/context/SubscriptionContext";
import { usePopUp } from "@app/hooks";
import { useDeleteGatewayPool, useListGatewayPools } from "@app/hooks/api/gateway-pools";
import { TGatewayPool } from "@app/hooks/api/gateway-pools/types";

import { EditGatewayPoolModal } from "./EditGatewayPoolModal";
import { PoolConnectedResourcesDrawer } from "./PoolConnectedResourcesDrawer";
import { PoolDetailSheet } from "./PoolDetailSheet";
import { PoolHealthBadge } from "./PoolHealthBadge";

type Props = {
  search: string;
};

export const GatewayPoolsContent = ({ search }: Props) => {
  const { subscription } = useSubscription();
  const isEnterprise = subscription?.gatewayPool;
  const [selectedPoolId, setSelectedPoolId] = useState<string | null>(null);
  const [resourcesPool, setResourcesPool] = useState<{ id: string; name: string } | null>(null);
  const { data: pools, isLoading: isPoolsLoading } = useListGatewayPools({
    refetchInterval: 15_000,
    enabled: Boolean(isEnterprise)
  });
  const deletePool = useDeleteGatewayPool();

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "editPool",
    "deletePool"
  ] as const);

  const filteredPools = pools?.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const selectedPool = pools?.find((p) => p.id === selectedPoolId) ?? null;

  const handleDeletePool = async () => {
    const pool = popUp.deletePool.data as TGatewayPool;
    if (!pool) return;

    try {
      await deletePool.mutateAsync(pool.id);
      createNotification({ type: "success", text: `已删除池“${pool.name}”` });
      handlePopUpToggle("deletePool", false);
      if (selectedPoolId === pool.id) setSelectedPoolId(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete pool";
      createNotification({ type: "error", text: message });
    }
  };

  return (
    <div>
      {!isPoolsLoading && !filteredPools?.length ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {pools?.length ? <SearchIcon /> : <DoorClosedIcon />}
            </EmptyMedia>
            <EmptyTitle>
              {pools?.length ? "没有匹配搜索条件的网关池" : "未配置网关池"}
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table className="w-full min-w-[52rem]">
          <TableHeader>
            <TableRow>
              <TableHead>
                <TableHeadLabel>名称</TableHeadLabel>
              </TableHead>
              <TableHead>
                <TableHeadLabel>已连接</TableHeadLabel>
              </TableHead>
              <TableHead>
                <TableHeadLabel>健康</TableHeadLabel>
              </TableHead>
              <TableHead variant="action" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPoolsLoading &&
              ["first", "second", "third"].map((row) => (
                <TableRow key={`pool-skeleton-${row}`}>
                  {["name", "connected", "health", "actions"].map((cell) => (
                    <TableCell key={`pool-skeleton-${row}-${cell}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {filteredPools?.map((pool) => (
              <TableRow key={pool.id} onClick={() => setSelectedPoolId(pool.id)}>
                <TableCell className="font-medium">
                  <span className="block truncate">{pool.name}</span>
                </TableCell>
                <TableCell>
                  {pool.connectedResourcesCount > 0 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setResourcesPool({ id: pool.id, name: pool.name });
                      }}
                      className="cursor-pointer text-foreground underline decoration-muted underline-offset-2 hover:decoration-foreground"
                    >
                      {pool.connectedResourcesCount} 资源
                      {pool.connectedResourcesCount !== 1 ? "s" : ""}
                    </button>
                  ) : (
                    <span className="text-muted">&mdash;</span>
                  )}
                </TableCell>
                <TableCell>
                  <PoolHealthBadge pool={pool} />
                </TableCell>
                <TableCell variant="action">
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    role="presentation"
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <IconButton aria-label="网关池选项" variant="ghost" size="sm">
                          <MoreHorizontalIcon />
                        </IconButton>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSelectedPoolId(pool.id)}>
                          <Settings2Icon />
                          管理网关
                        </DropdownMenuItem>
                        {pool.connectedResourcesCount > 0 && (
                          <DropdownMenuItem
                            onClick={() =>
                              setResourcesPool({
                                id: pool.id,
                                name: pool.name
                              })
                            }
                          >
                            <ExternalLinkIcon />
                            查看资源
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => handlePopUpOpen("editPool", pool)}>
                          <PencilIcon />
                          编辑
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handlePopUpOpen("deletePool", pool)}
                          variant="danger"
                        >
                          <TrashIcon />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <PoolDetailSheet
        isOpen={Boolean(selectedPoolId)}
        onOpenChange={(open) => {
          if (!open) setSelectedPoolId(null);
        }}
        pool={selectedPool}
      />
      {resourcesPool && (
        <PoolConnectedResourcesDrawer
          isOpen={Boolean(resourcesPool)}
          onOpenChange={(open) => {
            if (!open) setResourcesPool(null);
          }}
          poolId={resourcesPool.id}
          poolName={resourcesPool.name}
        />
      )}
      <EditGatewayPoolModal
        isOpen={popUp.editPool.isOpen}
        onToggle={(isOpen) => handlePopUpToggle("editPool", isOpen)}
        pool={popUp.editPool.data as TGatewayPool}
      />
      <AlertDialog
        isPending={deletePool.isPending}
        open={popUp.deletePool.isOpen}
        confirmationValue={(popUp.deletePool.data as TGatewayPool | undefined)?.name}
        onOpenChange={(open) => handlePopUpToggle("deletePool", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要删除网关池吗？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将从您的组织中永久移除该网关池。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            inputProps={{ placeholder: (popUp.deletePool.data as TGatewayPool)?.name }}
          />
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>删除此网关池的操作无法撤销。</AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                handleDeletePool();
              }}
            >
              删除池
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

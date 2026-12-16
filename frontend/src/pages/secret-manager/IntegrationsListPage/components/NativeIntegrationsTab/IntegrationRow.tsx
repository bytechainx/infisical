import { useMemo } from "react";
import {
  faCalendarCheck,
  faCheck,
  faInfoCircle,
  faRefresh,
  faTrash,
  faWarning,
  faXmark
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { format } from "date-fns";
import { twMerge } from "tailwind-merge";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  IconButton,
  ProviderIcon,
  RowLink,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import { TCloudIntegration } from "@app/hooks/api/integrations/types";
import { TIntegration } from "@app/hooks/api/types";

import { getIntegrationDestination, IntegrationDetails } from "./IntegrationDetails";

type IProps = {
  integration: TIntegration;
  environment?: { name: string; slug: string; id: string };
  onRemoveIntegration: VoidFunction;
  onManualSyncIntegration: VoidFunction;
  cloudIntegration: TCloudIntegration;
};

export const IntegrationRow = ({
  integration,
  environment,
  onRemoveIntegration,
  onManualSyncIntegration,
  cloudIntegration
}: IProps) => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  const { id, secretPath, syncMessage, isSynced } = integration;

  const failureMessage = useMemo(() => {
    if (isSynced === false) {
      if (syncMessage)
        try {
          return JSON.stringify(JSON.parse(syncMessage), null, 2);
        } catch {
          return syncMessage;
        }

      return "An Unknown Error Occurred.";
    }
    return null;
  }, [isSynced, syncMessage]);

  return (
    <TableRow
      linked
      className={twMerge(isSynced === false && "bg-danger/5 hover:bg-danger/10")}
      key={`integration-${id}`}
    >
      <TableCell>
        <RowLink
          to="/organizations/$orgId/projects/secret-management/$projectId/integrations/$integrationId"
          params={{
            orgId: currentOrg.id,
            integrationId: integration.id,
            projectId: currentProject.id
          }}
        >
          <div className="flex items-center gap-2">
            <ProviderIcon
              alt={`${cloudIntegration?.name} 集成`}
              icon={cloudIntegration?.image}
              className="h-5 w-5"
            />
            <span className="hidden lg:inline">{cloudIntegration?.name}</span>
          </div>
        </RowLink>
      </TableCell>
      <TableCell isTruncatable className="min-w-32">
        {secretPath && (
          <Tooltip hoverable delayDuration={50}>
            <TooltipTrigger asChild>
              <p className="truncate">{secretPath}</p>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-2xl break-words">
              {secretPath}
            </TooltipContent>
          </Tooltip>
        )}
      </TableCell>
      <TableCell>{environment?.name ?? "-"}</TableCell>
      <TableCell isTruncatable className="min-w-20">
        <div className="flex items-center gap-2">
          <p className="truncate">{getIntegrationDestination(integration)}</p>
          <Tooltip hoverable delayDuration={50}>
            <TooltipTrigger asChild>
              <FontAwesomeIcon icon={faInfoCircle} className="text-muted" />
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-lg min-w-[20rem]">
              <IntegrationDetails integration={integration} />
            </TooltipContent>
          </Tooltip>
        </div>
      </TableCell>
      <TableCell>
        {typeof integration.isSynced !== "boolean" ? (
          <Badge variant="info" key={integration.id}>
            待同步
          </Badge>
        ) : (
          <Tooltip hoverable delayDuration={50}>
            <TooltipTrigger asChild>
              <div className="w-min whitespace-nowrap">
                <Badge variant={integration.isSynced ? "success" : "danger"} key={integration.id}>
                  <div className="flex items-center space-x-1">
                    <FontAwesomeIcon icon={integration.isSynced ? faCheck : faWarning} />
                    <div>{integration.isSynced ? "已同步" : "未同步"}</div>
                  </div>
                </Badge>
              </div>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-sm">
              <div className="flex flex-col gap-2 py-1">
                {integration.lastUsed && (
                  <div>
                    <div
                      className={`mb-2 flex self-start ${!isSynced ? "text-warning" : "text-success"}`}
                    >
                      <FontAwesomeIcon
                        icon={faCalendarCheck}
                        className="ml-1 pt-0.5 pr-1.5 text-sm"
                      />
                      <div className="text-xs">上次同步</div>
                    </div>
                    <div className="rounded-sm bg-surface-active p-2 text-xs">
                      {format(new Date(integration.lastUsed!), "yyyy-MM-dd, hh:mm aaa")}
                    </div>
                  </div>
                )}
                {failureMessage && (
                  <div>
                    <div className="mb-2 flex self-start text-danger">
                      <FontAwesomeIcon icon={faXmark} className="ml-1 pt-0.5 pr-1.5 text-sm" />
                      <div className="text-xs">失败原因</div>
                    </div>
                    <div className="rounded-sm bg-surface-active p-2 text-xs">{failureMessage}</div>
                  </div>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </TableCell>
      <TableCell data-row-interactive>
        <div className="flex gap-2 whitespace-nowrap">
          <Tooltip hoverable delayDuration={50}>
            <TooltipTrigger asChild>
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  onManualSyncIntegration();
                }}
                aria-label="同步"
                variant="ghost"
              >
                <FontAwesomeIcon icon={faRefresh} />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm text-center">手动同步</TooltipContent>
          </Tooltip>
          <ProjectPermissionCan
            I={ProjectPermissionActions.Delete}
            a={ProjectPermissionSub.Integrations}
          >
            {(isAllowed: boolean) => (
              <Tooltip hoverable delayDuration={50}>
                <TooltipTrigger asChild>
                  <span>
                    <IconButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveIntegration();
                      }}
                      aria-label="删除"
                      isDisabled={!isAllowed}
                      variant="danger"
                    >
                      <FontAwesomeIcon icon={faTrash} className="px-1" />
                    </IconButton>
                  </span>
                </TooltipTrigger>
                <TooltipContent>移除集成</TooltipContent>
              </Tooltip>
            )}
          </ProjectPermissionCan>
        </div>
      </TableCell>
    </TableRow>
  );
};

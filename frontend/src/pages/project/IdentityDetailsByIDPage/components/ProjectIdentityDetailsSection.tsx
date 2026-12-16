import { subject } from "@casl/ability";
import { format } from "date-fns";
import { BanIcon, CheckIcon, ClipboardListIcon, PencilIcon, VaultIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  ButtonGroup,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  OrgIcon,
  ProjectIcon,
  SubOrgIcon,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ProjectPermissionIdentityActions, ProjectPermissionSub, useProject } from "@app/context";
import { getProjectLabel, hidesProjects } from "@app/helpers/project";
import { usePopUp, useTimedReset } from "@app/hooks";
import { identityAuthToNameMap, TProjectIdentity } from "@app/hooks/api";
import { IdentityProjectMembershipV1 } from "@app/hooks/api/identities/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectIdentityModal } from "@app/pages/project/AccessControlPage/components/IdentityTab/components/ProjectIdentityModal";

type Props = {
  identity: TProjectIdentity;
  isOrgIdentity?: boolean;
  isSubOrgIdentity?: boolean;
  membership: IdentityProjectMembershipV1;
};

export const ProjectIdentityDetailsSection = ({
  identity,
  isOrgIdentity,
  isSubOrgIdentity,
  membership
}: Props) => {
  const { currentProject } = useProject();
  const projectsHidden = hidesProjects(currentProject?.type);
  const isPam = currentProject?.type === ProjectType.PAM;
  const isAgentVault = currentProject?.type === ProjectType.AgentVault;
  const isSecretScanning = currentProject?.type === ProjectType.SecretScanning;

  let productLabel = "Project";
  if (projectsHidden) {
    productLabel = getProjectLabel(currentProject?.type);
  } else if (isPam) {
    productLabel = "PAM";
  }

  let joinedLabel = "Joined project";
  if (projectsHidden) {
    joinedLabel = `Joined ${getProjectLabel(currentProject?.type).toLowerCase()}`;
  } else if (isPam) {
    joinedLabel = "Joined PAM";
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });

  const { popUp, handlePopUpToggle, handlePopUpOpen } = usePopUp(["editIdentity"] as const);

  return (
    <>
      <Card className="w-full @4xl:max-w-[24rem] @4xl:shrink-0">
        <CardHeader className="border-b">
          <CardTitle>详情</CardTitle>
          <CardDescription>机器身份详情</CardDescription>
          {!isOrgIdentity && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionIdentityActions.Edit}
                a={subject(ProjectPermissionSub.Identity, {
                  identityId: identity.id
                })}
              >
                {(isAllowed) => (
                  <IconButton
                    aria-label="编辑机器身份"
                    isDisabled={!isAllowed}
                    onClick={() => {
                      handlePopUpOpen("editIdentity");
                    }}
                    size="xs"
                    variant="outline"
                  >
                    <PencilIcon />
                  </IconButton>
                )}
              </ProjectPermissionCan>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{identity.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>ID</DetailLabel>
              <DetailValue className="flex items-center gap-x-1">
                {identity.id}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <IconButton
                      aria-label="复制机器身份 ID"
                      onClick={async () => {
                        if (!(await copyToClipboardOrNotify(identity.id))) return;
                        setCopyTextId("Copied");
                      }}
                      variant={isCopyingId ? "ghost" : "ghost-muted"}
                      size="xs"
                    >
                      {isCopyingId ? <CheckIcon /> : <ClipboardListIcon />}
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isCopyingId ? "已复制机器身份 ID" : "复制机器身份 ID"}
                  </TooltipContent>
                </Tooltip>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>管理者</DetailLabel>
              <DetailValue>
                {isOrgIdentity ? (
                  <Badge variant={isSubOrgIdentity ? "sub-org" : "org"}>
                    {isSubOrgIdentity ? <SubOrgIcon /> : <OrgIcon />}
                    {isSubOrgIdentity ? "子" : ""}组织
                  </Badge>
                ) : (
                  <Badge
                    // eslint-disable-next-line no-nested-ternary
                    variant={isAgentVault ? "av" : isSecretScanning ? "ss" : "project"}
                  >
                    {isAgentVault ? <VaultIcon /> : <ProjectIcon />}
                    {productLabel}
                  </Badge>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>元数据</DetailLabel>
              <DetailValue className="flex flex-wrap gap-2">
                {identity?.metadata?.length ? (
                  identity.metadata?.map((el) => (
                    <ButtonGroup className="min-w-0" key={el.id}>
                      <Badge isTruncatable>
                        <span>{el.key}</span>
                      </Badge>
                      <Badge variant="outline" isTruncatable>
                        <span>{el.value}</span>
                      </Badge>
                    </ButtonGroup>
                  ))
                ) : (
                  <span className="text-muted">—</span>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>{isOrgIdentity ? joinedLabel : "已创建"}</DetailLabel>
              <DetailValue>{format(membership.createdAt, "PPpp")}</DetailValue>
            </Detail>
            {!isOrgIdentity && (
              <>
                <Detail>
                  <DetailLabel>上次登录方式</DetailLabel>
                  <DetailValue>
                    {membership.lastLoginAuthMethod ? (
                      identityAuthToNameMap[membership.lastLoginAuthMethod]
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>上次登录时间</DetailLabel>
                  <DetailValue>
                    {membership.lastLoginTime ? (
                      format(membership.lastLoginTime, "PPpp")
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>删除保护</DetailLabel>
                  <DetailValue>
                    {identity.hasDeleteProtection ? (
                      <Badge variant="success">
                        <CheckIcon />
                        已启用
                      </Badge>
                    ) : (
                      <Badge variant="neutral">
                        <BanIcon />
                        已禁用
                      </Badge>
                    )}
                  </DetailValue>
                </Detail>
              </>
            )}
          </DetailGroup>
        </CardContent>
      </Card>
      <Dialog
        open={popUp.editIdentity.isOpen}
        onOpenChange={(open) => handlePopUpToggle("editIdentity", open)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              编辑 {isAgentVault || projectsHidden ? "机器" : "项目"} 身份
            </DialogTitle>
            <DialogDescription>
              更新身份的名称、删除保护和元数据。
            </DialogDescription>
          </DialogHeader>
          <ProjectIdentityModal
            identity={identity}
            onClose={() => handlePopUpToggle("editIdentity", false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

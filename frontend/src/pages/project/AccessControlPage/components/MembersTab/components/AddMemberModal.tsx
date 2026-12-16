import { useEffect, useMemo } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { CircleAlertIcon, RefreshCwIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { RoleOptionContent } from "@app/components/roles";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionMemberActions,
  OrgPermissionSubjects,
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useOrganization,
  useOrgPermission,
  useProject,
  useProjectPermission
} from "@app/context";
import { isValidEmail } from "@app/helpers/email";
import { getProjectLabel, hidesProjects } from "@app/helpers/project";
import { findProjectDefaultRole } from "@app/helpers/roles";
import { useScopeVariant } from "@app/hooks";
import {
  useAddUserToWsNonE2EE,
  useGetAvailableProjectUsers,
  useGetOrgUsers,
  useGetProjectRoles,
  useGetWorkspaceUsers
} from "@app/hooks/api";
import { ProjectVersion } from "@app/hooks/api/projects/types";
import { TAvailableProjectUser } from "@app/hooks/api/users/types";
import { UsePopUpState } from "@app/hooks/usePopUp";
import { filterByGrantConditions, getMemberAssignRoleConditions } from "@app/lib/fn/permission";
import { useProjectRoleCreation } from "@app/pages/project/RoleDetailsBySlugPage/components/useProjectRoleCreation";

const addMemberFormSchema = z.object({
  orgMemberships: z
    .array(
      z.object({
        label: z.string().trim(),
        value: z.string().trim()
      })
    )
    .min(1),
  projectRoleSlugs: z.array(z.object({ slug: z.string().trim(), name: z.string().trim() })).min(1)
});

type TAddMemberForm = z.infer<typeof addMemberFormSchema>;

const getUserLabel = ({ firstName, lastName, email, username }: TAvailableProjectUser) =>
  firstName && lastName ? `${firstName} ${lastName}` : firstName || lastName || email || username;

type Props = {
  popUp: UsePopUpState<["addMember"]>;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addMember"]>, state?: boolean) => void;
};

export const AddMemberModal = ({ popUp, handlePopUpToggle }: Props) => {
  const scopeVariant = useScopeVariant();
  const { t } = useTranslation();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const navigate = useNavigate({ from: "" });
  const { permission: orgPermission } = useOrgPermission();
  const { permission: projectPermission } = useProjectPermission();
  const requesterEmail = useSearch({
    strict: false,
    select: (el) => el?.requesterEmail
  });

  const orgId = currentOrg?.id || "";
  const projectId = currentProject?.id || "";
  const productLabel = getProjectLabel(currentProject?.type);
  const projectsHidden = hidesProjects(currentProject?.type);

  const {
    data: members,
    isPending: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers
  } = useGetWorkspaceUsers(projectId);
  const {
    data: availableUsers,
    isPending: isAvailableUsersLoading,
    isError: isAvailableUsersError,
    refetch: refetchAvailableUsers
  } = useGetAvailableProjectUsers(projectId, currentProject?.type);

  const {
    data: roles,
    isPending: isRolesLoading,
    isFetching: isRolesFetching,
    isError: isRolesError,
    refetch: refetchRoles
  } = useGetProjectRoles(currentProject?.id || "", currentProject?.type);

  const canAddMembers = projectPermission.can(
    ProjectPermissionMemberActions.Create,
    ProjectPermissionSub.Member
  );
  const canInviteNewMembers = orgPermission.can(
    OrgPermissionMemberActions.Create,
    OrgPermissionSubjects.Member
  );
  const { data: orgUsers } = useGetOrgUsers(orgId, {
    enabled: orgPermission.can(OrgPermissionMemberActions.Read, OrgPermissionSubjects.Member)
  });
  const isReferenceDataLoading = isMembersLoading || isAvailableUsersLoading || isRolesLoading;
  const hasReferenceDataError = isMembersError || isAvailableUsersError || isRolesError;

  const assignRoleConditions = useMemo(
    () => getMemberAssignRoleConditions(projectPermission),
    [projectPermission]
  );

  const filteredRoles = useMemo(
    () =>
      filterByGrantConditions(roles ?? [], {
        getKey: (role) => role.slug,
        allowed: assignRoleConditions?.roles,
        forbidden: assignRoleConditions?.forbiddenRoles
      }),
    [roles, assignRoleConditions]
  );

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { isSubmitting, errors }
  } = useForm<TAddMemberForm>({
    resolver: zodResolver(addMemberFormSchema),
    defaultValues: { orgMemberships: [], projectRoleSlugs: [] }
  });

  const defaultRole = findProjectDefaultRole(filteredRoles, currentProject);

  useEffect(() => {
    if (!popUp.addMember.isOpen || !defaultRole) return;
    if (getValues("projectRoleSlugs").length) return;
    setValue("projectRoleSlugs", [{ slug: defaultRole.slug, name: defaultRole.name }]);
  }, [popUp.addMember.isOpen, defaultRole]);

  const { mutateAsync: addUserToProject } = useAddUserToWsNonE2EE();

  const { creation: roleCreation, upgradeGate: roleUpgradeGate } =
    useProjectRoleCreation<TAddMemberForm["projectRoleSlugs"][number]>();

  useEffect(() => {
    if (requesterEmail) {
      handlePopUpToggle("addMember", true);
    }
  }, [requesterEmail]);

  const onAddMembers = async ({ orgMemberships, projectRoleSlugs }: TAddMemberForm) => {
    if (!canAddMembers || hasReferenceDataError) return;
    if (!currentProject) return;
    if (!currentOrg?.id) return;

    if (currentProject.version === ProjectVersion.V1) {
      createNotification({
        type: "error",
        text: "请升级您的项目以邀请新成员加入该项目。"
      });
    } else {
      await addUserToProject({
        usernames: orgMemberships.map((membership) => membership.value),
        orgId,
        projectId: currentProject.id,
        projectType: currentProject.type,
        roleSlugs: projectRoleSlugs.map((role) => role.slug)
      });
    }
    createNotification({
      text: `已成功将用户添加到 ${projectsHidden ? productLabel : "the project"}`,
      type: "success"
    });
    handlePopUpToggle("addMember", false);
    if (requesterEmail) {
      navigate({
        search: (prev) => ({ ...prev, requesterEmail: "" })
      });
    }
    reset();
  };

  const { append } = useFieldArray<TAddMemberForm>({ control, name: "orgMemberships" });
  const projectInviteList = useMemo(() => {
    const wsUserUsernames = new Set(members?.map((member) => member.user.username));
    const list = (availableUsers || []).map((user) => ({
      value: user.username,
      label: getUserLabel(user)
    }));

    const requester = requesterEmail
      ? availableUsers?.find((user) => user.username === requesterEmail)
      : undefined;
    const requesterStatus = {
      isProjectUser: Boolean(requesterEmail) && wsUserUsernames.has(requesterEmail as string),
      userId: requester?.id,
      userLabel: requester ? getUserLabel(requester) : "",
      hasRequester: Boolean(requester)
    };
    if (!requesterStatus.isProjectUser && requester) {
      setValue("orgMemberships", [{ value: requester.username, label: requesterStatus.userLabel }]);
    }

    const knownUsernames = new Set([
      ...wsUserUsernames,
      ...(availableUsers || []).flatMap((user) => [user.username, user.email].filter(Boolean)),
      ...(orgUsers || []).flatMap(({ user, inviteEmail }) =>
        [user?.username, user?.email, inviteEmail].filter(Boolean)
      )
    ]);

    return { list, requesterStatus, knownUsernames };
  }, [availableUsers, members, orgUsers]);

  const selectedOrgMemberships = watch("orgMemberships");
  const selectedRoleSlugs = watch("projectRoleSlugs");

  return (
    <Dialog
      open={popUp?.addMember?.isOpen}
      onOpenChange={(isOpen) => {
        if (!isOpen && requesterEmail)
          navigate({
            search: (prev) => ({ ...prev, requesterEmail: "" })
          });
        handlePopUpToggle("addMember", isOpen);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {projectsHidden
              ? `向 ${productLabel} 添加成员`
              : (t("section.members.add-dialog.add-member-to-project") as string)}
          </DialogTitle>
          <DialogDescription>{t("section.members.add-dialog.user-will-email")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onAddMembers)} className="flex flex-col gap-4">
          {!canAddMembers && (
            <Alert variant="warning">
              <CircleAlertIcon />
              <AlertTitle>需要权限</AlertTitle>
              <AlertDescription>
                您没有权限将用户添加到此 {productLabel.toLowerCase()}.
              </AlertDescription>
            </Alert>
          )}
          {hasReferenceDataError && (
            <Alert variant="danger">
              <CircleAlertIcon />
              <AlertTitle>无法加载成员选项</AlertTitle>
              <AlertDescription>
                <span>重试以加载符合条件的用户和角色。</span>
                <Button
                  size="xs"
                  variant="danger"
                  onClick={() =>
                    Promise.all([refetchMembers(), refetchAvailableUsers(), refetchRoles()]).catch(
                      () => undefined
                    )
                  }
                >
                  <RefreshCwIcon />
                  重试
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <Controller
            control={control}
            name="orgMemberships"
            render={({ field }) => (
              <Field>
                <FieldLabel className="sr-only">
                  {`邀请用户加入 ${productLabel.toLowerCase()}`}
                </FieldLabel>
                <FieldContent>
                  {canInviteNewMembers ? (
                    <Combobox
                      listFooter={
                        projectInviteList.list.length ? undefined : (
                          <>
                            所有组织成员均已分配给{" "}
                            {projectsHidden ? productLabel : "此项目"}.
                          </>
                        )
                      }
                      creation={{
                        mode: "inline",
                        onCreate: (inputValue) => append({ label: inputValue, value: inputValue }),
                        formatLabel: (inputValue) => `Invite "${inputValue}"`,
                        emptyLabel:
                          "Invite new users to your organization by typing out their email address.",
                        isValid: (input) =>
                          Boolean(input) &&
                          isValidEmail(input) &&
                          !projectInviteList.knownUsernames.has(input)
                      }}
                      placeholder="添加一个或多个用户..."
                      searchAriaLabel="Search users"
                      multiple
                      name="members"
                      options={projectInviteList.list}
                      value={field.value}
                      onValueChange={field.onChange}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      isError={!!errors.orgMemberships?.length}
                      isLoading={isReferenceDataLoading}
                      isDisabled={!canAddMembers || hasReferenceDataError}
                    />
                  ) : (
                    <Combobox
                      placeholder="添加一个或多个用户..."
                      searchAriaLabel="Search users"
                      multiple
                      name="members"
                      options={projectInviteList.list}
                      value={field.value}
                      onValueChange={field.onChange}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      isError={!!errors.orgMemberships?.length}
                      isLoading={isReferenceDataLoading}
                      isDisabled={!canAddMembers || hasReferenceDataError}
                    />
                  )}
                </FieldContent>
                <FieldError>{errors.orgMemberships?.[0]?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="projectRoleSlugs"
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field>
                <FieldLabel className="sr-only">选择角色</FieldLabel>
                <FieldContent className="flex-row items-center gap-2">
                  <Combobox
                    options={filteredRoles}
                    renderOption={(option) => <RoleOptionContent role={option} />}
                    placeholder="选择角色..."
                    searchAriaLabel="Search roles"
                    value={value}
                    onValueChange={onChange}
                    multiple
                    getOptionValue={(option) => option.slug}
                    getOptionKeywords={(option) => [option.slug]}
                    getOptionLabel={(option) => option.name}
                    creation={roleCreation}
                    isError={Boolean(error)}
                    isLoading={isReferenceDataLoading}
                    isDisabled={!canAddMembers || hasReferenceDataError}
                  />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <IconButton
                        variant="outline"
                        aria-label="刷新角色"
                        isDisabled={isRolesFetching}
                        onClick={() => refetchRoles()}
                      >
                        <RefreshCwIcon className={isRolesFetching ? "animate-spin" : undefined} />
                      </IconButton>
                    </TooltipTrigger>
                    <TooltipContent>刷新角色</TooltipContent>
                  </Tooltip>
                </FieldContent>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          {requesterEmail && projectInviteList.requesterStatus.isProjectUser && (
            <Alert variant="danger">
              <AlertDescription>
                所请求的用户属于 {projectsHidden ? productLabel : "该项目"}.
              </AlertDescription>
            </Alert>
          )}
          {requesterEmail &&
            !projectInviteList.requesterStatus.isProjectUser &&
            projectInviteList.requesterStatus.hasRequester && (
              <Alert>
                <AlertDescription>
                  <p>
                    分配角色以向请求用户授予访问权限{" "}
                    <b>{projectInviteList.requesterStatus.userLabel}</b>.
                  </p>
                </AlertDescription>
              </Alert>
            )}
          <DialogFooter>
            <Button
              variant="ghost"
              type="button"
              onClick={() => handlePopUpToggle("addMember", false)}
            >
              取消
            </Button>
            <Button
              type="submit"
              variant={scopeVariant}
              isPending={isSubmitting}
              isDisabled={
                isSubmitting ||
                !canAddMembers ||
                hasReferenceDataError ||
                isReferenceDataLoading ||
                selectedOrgMemberships.length === 0 ||
                selectedRoleSlugs.length === 0
              }
            >
              添加成员
            </Button>
          </DialogFooter>
        </form>
        {roleUpgradeGate}
      </DialogContent>
    </Dialog>
  );
};

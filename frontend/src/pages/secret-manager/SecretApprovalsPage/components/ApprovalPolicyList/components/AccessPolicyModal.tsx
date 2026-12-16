import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import slugify from "@sindresorhus/slugify";
import axios from "axios";
import {
  CircleAlertIcon,
  GripVerticalIcon,
  InfoIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  TriangleAlertIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  Combobox,
  DiscardChangesAlertDialog,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  IconButton,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  SecretPathInput,
  Separator,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getMemberLabel } from "@app/helpers/members";
import { policyDetails } from "@app/helpers/policies";
import { useDiscardChangesGuard } from "@app/hooks";
import { useCreateSecretApprovalPolicy, useUpdateSecretApprovalPolicy } from "@app/hooks/api";
import {
  useCreateAccessApprovalPolicy,
  useUpdateAccessApprovalPolicy
} from "@app/hooks/api/accessApproval";
import {
  ApproverType,
  BypasserType,
  TAccessApprovalPolicy,
  TApprovalPolicyApproverInput
} from "@app/hooks/api/accessApproval/types";
import {
  ApprovalPolicyScope,
  ApprovalPolicyType,
  ApproverType as AutoApprovalApproverType
} from "@app/hooks/api/approvalPolicies";
import { TDelegatedApprovalPolicyInput } from "@app/hooks/api/delegatedApprovals";
import { TGroupMembership } from "@app/hooks/api/groups/types";
import { EnforcementLevel, PolicyType } from "@app/hooks/api/policies/enums";
import { onRequestError } from "@app/hooks/api/reactQuery";
import { fetchSecretApprovalPolicyImports } from "@app/hooks/api/secretApproval";
import {
  TSecretApprovalPolicy,
  TSecretApprovalPolicyImport
} from "@app/hooks/api/secretApproval/types";
import { ApiErrorTypes } from "@app/hooks/api/types";
import { TWorkspaceUser } from "@app/hooks/api/users/types";
import { AutoApprovalBuilder } from "@app/pages/pam/components/auto-approval/AutoApprovalBuilder";
import {
  isRuleComplete,
  serializeAutoApprovalDraft,
  TAutoApprovalDraft,
  toAutoApprovalConfig,
  toAutoApprovalDraft,
  toRequesterCheckValue,
  TRequesterCheckOptions
} from "@app/pages/pam/components/auto-approval/autoApprovalDraft";
import {
  TAutoApprovalSource,
  useAutoApprovalCatalog
} from "@app/pages/pam/components/auto-approval/autoApprovalSource";

import {
  approvalPolicyFormSchema,
  isValidMemberEmail,
  TApprovalPolicyFormSchema
} from "./approvalPolicyFormSchema";
import { groupApproversBySequence } from "./approvalPolicyRowUtils";
import { ApproverOption, ApproverOptionData } from "./ApproverOption";
import { DelegatedApprovalFields } from "./DelegatedApprovalFields";

const getApproverOptionValue = (option: ApproverOptionData) =>
  `${option.type}-${option.id ?? option.username ?? ""}`;

const getApproverOptionLabel = (option: ApproverOptionData) =>
  option.name ?? option.username ?? option.id ?? "Unknown approver";

const renderApproverOption = (option: ApproverOptionData) => (
  <ApproverOption option={option} label={getApproverOptionLabel(option)} />
);

const getApproverOptionKeywords = (option: ApproverOptionData) =>
  [option.name, option.memberEmail, option.username, option.id].filter((value): value is string =>
    Boolean(value)
  );

const MEMBER_EMAIL_HINT = "Enter an exact project member email address.";

const getManualMemberOption = (
  email: string,
  type: ApproverType.User | BypasserType.User
): ApproverOptionData => {
  const username = email.trim().toLowerCase();
  return { type, username, name: username };
};

const canAddMemberEmail = (input: string, options: readonly ApproverOptionData[]) => {
  const username = input.trim().toLowerCase();
  if (!isValidMemberEmail(username)) return false;

  return !options.some((option) =>
    [option.username, option.memberEmail].some((value) => value?.toLowerCase() === username)
  );
};

const formatMemberEmailCreateLabel = (input: string, options: readonly ApproverOptionData[]) => {
  if (!isValidMemberEmail(input.trim().toLowerCase())) return MEMBER_EMAIL_HINT;
  if (!canAddMemberEmail(input, options)) return "Member already listed";
  return `Use member email “${input.trim()}”`;
};

const hasOptionId = (option: ApproverOptionData): option is ApproverOptionData & { id: string } =>
  Boolean(option.id);

const getEmptyApprovalStep = () => ({ approvals: 1, user: [], group: [] });

const withFallbackApprovalStep = <T,>(steps: T[]) =>
  steps.length ? steps : [getEmptyApprovalStep()];

const hasAutoApproval = (draft: TAutoApprovalDraft) =>
  draft.inputs.length > 0 || draft.rules.length > 0;

const toDelegatedApprovalInput = (
  delegatedApproval: TApprovalPolicyFormSchema["delegatedApproval"]
): TDelegatedApprovalPolicyInput | undefined =>
  delegatedApproval?.type && delegatedApproval.connectionId
    ? { type: delegatedApproval.type, connectionId: delegatedApproval.connectionId }
    : undefined;

type Props = {
  isOpen?: boolean;
  initialPolicyType?: PolicyType;
  onToggle: (isOpen: boolean) => void;
  members?: TWorkspaceUser[];
  groups?: TGroupMembership[];
  projectId: string;
  projectSlug: string;
  editValues?: TAccessApprovalPolicy;
  hasApproverOptionsError: boolean;
  isRetryingApproverOptions: boolean;
  onRetryApproverOptions: () => void;
};

const Form = ({
  onToggle,
  members = [],
  groups = [],
  projectId,
  projectSlug,
  editValues,
  initialPolicyType,
  isEditMode,
  onDirtyChange,
  onSubmittingChange,
  onRequestClose,
  hasApproverOptionsError,
  isRetryingApproverOptions,
  onRetryApproverOptions
}: Props & {
  isEditMode: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  onSubmittingChange: (isSubmitting: boolean) => void;
  onRequestClose: () => void;
}) => {
  const [draggedItem, setDraggedItem] = useState<number | null>(null);
  const [directImports, setDirectImports] = useState<TSecretApprovalPolicyImport[] | null>(null);
  const [dragOverItem, setDragOverItem] = useState<number | null>(null);
  const editFormValues = useMemo<TApprovalPolicyFormSchema | undefined>(
    () =>
      editValues
        ? ({
            ...editValues,
            environments: editValues.environments,
            userApprovers:
              editValues.approvers
                ?.filter((approver) => approver.type === ApproverType.User)
                .map(({ id, type, name, isOrgMembershipActive }) => ({
                  id,
                  type: type as ApproverType.User,
                  name,
                  isOrgMembershipActive
                })) || [],
            groupApprovers:
              editValues.approvers
                ?.filter((approver) => approver.type === ApproverType.Group)
                .map(({ id, type, name }) => ({
                  id,
                  type: type as ApproverType.Group,
                  name
                })) || [],
            userBypassers:
              editValues.bypassers
                ?.filter((bypasser) => bypasser.type === BypasserType.User)
                .map(({ id, type }) => ({ id, type: type as BypasserType.User })) || [],
            groupBypassers:
              editValues.bypassers
                ?.filter((bypasser) => bypasser.type === BypasserType.Group)
                .map(({ id, type }) => ({ id, type: type as BypasserType.Group })) || [],
            approvals: editValues.approvals,
            allowedSelfApprovals: editValues.allowedSelfApprovals,
            bypassForMachineIdentities: editValues.bypassForMachineIdentities ?? true,
            enforceOnSecretImports: editValues.enforceOnSecretImports ?? false,
            maxTimePeriod: editValues.maxTimePeriod,
            requestExpirationTime: editValues.requestExpirationTime,
            requireJustification: editValues.requireJustification ?? false,
            sequenceApprovers: withFallbackApprovalStep(
              groupApproversBySequence(editValues.approvers, editValues.approvals)
            ),
            isDelegated: Boolean(editValues.delegatedApproval),
            delegatedApproval: editValues.delegatedApproval ?? {}
          } as TApprovalPolicyFormSchema)
        : undefined,
    [editValues]
  );
  const {
    control,
    handleSubmit,
    watch,
    resetField,
    setError,
    setValue,
    trigger,
    formState: { isDirty, isSubmitting, errors }
  } = useForm<TApprovalPolicyFormSchema>({
    resolver: zodResolver(approvalPolicyFormSchema),
    values: editFormValues,
    defaultValues: !editValues
      ? {
          policyType: initialPolicyType ?? PolicyType.ChangePolicy,
          secretPath: "/",
          sequenceApprovers: [{ approvals: 1 }],
          isDelegated: false
        }
      : undefined
  });

  const savedAutoApprovalDraft = useMemo(
    () => toAutoApprovalDraft(editValues?.autoApproval),
    [editValues]
  );
  const isAutoApprovalSaved = hasAutoApproval(savedAutoApprovalDraft);
  const [autoApprovalDraft, setAutoApprovalDraft] = useState(savedAutoApprovalDraft);
  const [isAutoApprovalOn, setIsAutoApprovalOn] = useState(isAutoApprovalSaved);
  const [showAutoApprovalErrors, setShowAutoApprovalErrors] = useState(false);

  useEffect(() => {
    setAutoApprovalDraft(savedAutoApprovalDraft);
    setIsAutoApprovalOn(hasAutoApproval(savedAutoApprovalDraft));
    setShowAutoApprovalErrors(false);
  }, [savedAutoApprovalDraft]);

  const isAutoApprovalDirty =
    isAutoApprovalOn !== isAutoApprovalSaved ||
    (isAutoApprovalOn &&
      serializeAutoApprovalDraft(autoApprovalDraft) !==
        serializeAutoApprovalDraft(savedAutoApprovalDraft));

  useEffect(
    () => onDirtyChange(isDirty || isAutoApprovalDirty),
    [isDirty, isAutoApprovalDirty, onDirtyChange]
  );
  useEffect(() => onSubmittingChange(isSubmitting), [isSubmitting, onSubmittingChange]);

  const sequenceApproversFieldArray = useFieldArray({
    control,
    name: "sequenceApprovers"
  });

  const { currentProject } = useProject();

  const availableEnvironments = currentProject?.environments || [];
  const isAccessPolicyType = watch("policyType") === PolicyType.AccessPolicy;

  const autoApprovalSource = useMemo<TAutoApprovalSource>(
    () => ({
      policyType: ApprovalPolicyType.SecretChange,
      scope: ApprovalPolicyScope.Project,
      scopeId: projectId
    }),
    [projectId]
  );
  const { data: autoApprovalCatalog } = useAutoApprovalCatalog(
    autoApprovalSource,
    !isAccessPolicyType && isAutoApprovalOn
  );

  // An update that leaves autoApproval out keeps the stored rules, and empty lists clear them
  const getAutoApprovalInput = () => {
    if (!isEditMode) {
      return isAutoApprovalOn && hasAutoApproval(autoApprovalDraft)
        ? toAutoApprovalConfig(autoApprovalDraft)
        : undefined;
    }
    if (!isAutoApprovalOn) return isAutoApprovalSaved ? { inputs: [], rules: [] } : undefined;
    return isAutoApprovalDirty ? toAutoApprovalConfig(autoApprovalDraft) : undefined;
  };

  const { mutateAsync: createAccessApprovalPolicy } = useCreateAccessApprovalPolicy();
  const { mutateAsync: updateAccessApprovalPolicy } = useUpdateAccessApprovalPolicy();

  const { mutateAsync: createSecretApprovalPolicy } = useCreateSecretApprovalPolicy();
  const { mutateAsync: updateSecretApprovalPolicy } = useUpdateSecretApprovalPolicy();

  const enforcementLevel = watch("enforcementLevel");

  const formUserApprovers = watch("userApprovers");
  const formGroupApprovers = watch("groupApprovers");
  const formUserBypassers = watch("userBypassers");
  const formGroupBypassers = watch("groupBypassers");
  const formEnvironments = watch("environments");
  const formPolicyType = watch("policyType");
  const formSecretPath = watch("secretPath");
  const suggestedName =
    isEditMode || !formPolicyType || !formEnvironments?.length
      ? ""
      : slugify(
          [
            policyDetails[formPolicyType].name,
            ...formEnvironments.map((env) => env.slug),
            formSecretPath ?? ""
          ].join(" "),
          { lowercase: true, decamelize: false }
        )
          .slice(0, 255)
          .replace(/-+$/, "");
  const bypasserCount = (formUserBypassers || []).length + (formGroupBypassers || []).length;
  const allowedSelfApprovals = watch("allowedSelfApprovals");
  const isDelegatedMode = isAccessPolicyType && watch("isDelegated");
  const isLegacyApprovalPolicy = Boolean(editValues) && editValues?.delegatedApproval === undefined;

  const getWorkflowDescription = () => {
    if (isLegacyApprovalPolicy)
      return "This policy cannot use an external approval system. Create a new policy to use one.";

    return isDelegatedMode
      ? "Requests under this policy cannot be approved in Infisical."
      : "Requests are reviewed by Infisical approvers in this project.";
  };

  const handleWorkflowChange = (isDelegated: boolean, onChange: (value: boolean) => void) => {
    onChange(isDelegated);

    if (!isDelegated && !sequenceApproversFieldArray.fields.length) {
      sequenceApproversFieldArray.append(getEmptyApprovalStep());
    }
  };

  const handleCreatePolicy = async ({
    environments,
    groupApprovers,
    userApprovers,
    groupBypassers,
    userBypassers,
    sequenceApprovers,
    isDelegated,
    delegatedApproval,
    enforceOnSecretImports,
    ...data
  }: TApprovalPolicyFormSchema): Promise<{ changePolicy?: TSecretApprovalPolicy } | undefined> => {
    if (!projectId) return undefined;

    const bypassers = [...userBypassers, ...groupBypassers];
    let changePolicy: TSecretApprovalPolicy | undefined;

    if (data.policyType === PolicyType.ChangePolicy) {
      ({ approval: changePolicy } = await createSecretApprovalPolicy({
        ...data,
        enforceOnSecretImports,
        approvers: [...userApprovers, ...groupApprovers],
        bypassers: bypassers.length > 0 ? bypassers : undefined,
        environments: environments.map((env) => env.slug),
        projectId: currentProject?.id || "",
        autoApproval: getAutoApprovalInput()
      }));
    } else if (isDelegated) {
      await createAccessApprovalPolicy({
        ...data,
        enforcementLevel: EnforcementLevel.Hard,
        allowedSelfApprovals: false,
        delegatedApproval: toDelegatedApprovalInput(delegatedApproval),
        environments: environments.map((env) => env.slug),
        projectSlug
      });
    } else {
      await createAccessApprovalPolicy({
        ...data,
        approvers: sequenceApprovers?.flatMap((approvers, index) =>
          approvers.user
            .map((el) => ({ ...el, sequence: index + 1 }) as TApprovalPolicyApproverInput)
            .concat(approvers.group.map((el) => ({ ...el, sequence: index + 1 })))
        ),
        approvalsRequired: sequenceApprovers?.map((el, index) => ({
          stepNumber: index + 1,
          numberOfApprovals: el.approvals
        })),
        bypassers: bypassers.length > 0 ? bypassers : undefined,
        environments: environments.map((env) => env.slug),
        projectSlug
      });
    }
    createNotification({
      type: "success",
      text: "成功创建策略"
    });
    return { changePolicy };
  };

  const handleUpdatePolicy = async ({
    environments,
    userApprovers,
    groupApprovers,
    userBypassers,
    groupBypassers,
    sequenceApprovers,
    isDelegated,
    delegatedApproval,
    enforceOnSecretImports,
    ...data
  }: TApprovalPolicyFormSchema): Promise<{ changePolicy?: TSecretApprovalPolicy } | undefined> => {
    if (!projectId || !projectSlug) return undefined;
    if (!editValues?.id) return undefined;

    const bypassers = [...userBypassers, ...groupBypassers];
    let changePolicy: TSecretApprovalPolicy | undefined;

    if (data.policyType === PolicyType.ChangePolicy) {
      ({ approval: changePolicy } = await updateSecretApprovalPolicy({
        id: editValues?.id,
        ...data,
        enforceOnSecretImports,
        approvers: [...userApprovers, ...groupApprovers],
        bypassers: bypassers.length > 0 ? bypassers : undefined,
        projectId: currentProject?.id || "",
        environments: environments.map((env) => env.slug),
        autoApproval: getAutoApprovalInput()
      }));
    } else if (isDelegated) {
      await updateAccessApprovalPolicy({
        id: editValues?.id,
        ...data,
        enforcementLevel: EnforcementLevel.Hard,
        allowedSelfApprovals: false,
        delegatedApproval: toDelegatedApprovalInput(delegatedApproval),
        environments: environments.map((env) => env.slug),
        projectSlug
      });
    } else {
      await updateAccessApprovalPolicy({
        id: editValues?.id,
        ...data,
        approvers: sequenceApprovers?.flatMap((approvers, index) =>
          approvers.user
            .map((el) => ({ ...el, sequence: index + 1 }) as TApprovalPolicyApproverInput)
            .concat(approvers.group.map((el) => ({ ...el, sequence: index + 1 })))
        ),
        approvalsRequired: sequenceApprovers?.map((el, index) => ({
          stepNumber: index + 1,
          numberOfApprovals: el.approvals
        })),
        bypassers: bypassers.length > 0 ? bypassers : undefined,
        environments: environments.map((env) => env.slug),
        delegatedApproval: editValues.delegatedApproval ? null : undefined,
        projectSlug
      });
    }
    createNotification({
      type: "success",
      text: "成功更新策略"
    });
    return { changePolicy };
  };

  // Imports that still read their source directly are not converted when the policy starts requiring approval
  // for imported secrets, so once it is saved the admin is shown which ones to recreate.
  const showDirectImports = async (policy: TSecretApprovalPolicy) => {
    try {
      const imports = await fetchSecretApprovalPolicyImports({
        policyId: policy.id,
        isReplication: false
      });
      if (!imports.length) return false;
      setDirectImports(imports);
      return true;
    } catch (error) {
      console.error(error);
      createNotification({
        type: "warning",
        text: "策略已保存，但无法列出忽略该策略的导入项。请检查此路径的导入项，并重建任何直接读取其来源的导入项。"
      });
      return false;
    }
  };

  const handleFormSubmit = async (data: TApprovalPolicyFormSchema) => {
    if (
      data.policyType === PolicyType.ChangePolicy &&
      isAutoApprovalOn &&
      autoApprovalDraft.rules.some(
        (rule) => !isRuleComplete(rule, autoApprovalCatalog?.connections)
      )
    ) {
      setShowAutoApprovalErrors(true);
      createNotification({ type: "error", text: "保存前请先完成自动审批规则配置" });
      return;
    }

    let saved: Awaited<ReturnType<typeof handleCreatePolicy>>;
    try {
      saved = isEditMode ? await handleUpdatePolicy(data) : await handleCreatePolicy(data);
    } catch (error) {
      const serverResponse = axios.isAxiosError(error) ? error.response?.data : undefined;
      const message = serverResponse?.message;

      if (
        typeof message === "string" &&
        message.startsWith("A policy for secret path") &&
        message.includes("already exists in environment")
      ) {
        setError("secretPath", { type: "server", message }, { shouldFocus: true });
        return;
      }

      if (serverResponse?.error === ApiErrorTypes.BadRequestError) onRequestError(error);
      return;
    }
    if (!saved) return;

    if (saved.changePolicy?.enforceOnSecretImports && (await showDirectImports(saved.changePolicy)))
      return;
    onToggle(false);
  };

  const memberOptions = useMemo<ApproverOptionData[]>(
    () =>
      members.map((member) => ({
        id: member.user.id,
        type: ApproverType.User,
        name: getMemberLabel(member),
        memberEmail: member.user.username,
        isOrgMembershipActive: member.user.isOrgMembershipActive
      })),
    [members]
  );

  const groupOptions = useMemo(
    () =>
      groups?.map(({ group }) => ({
        id: group.id,
        type: ApproverType.Group,
        name: group.name
      })),
    [groups]
  );

  const approverOptions = useMemo<ApproverOptionData[]>(
    () => [...memberOptions, ...(groupOptions ?? [])],
    [memberOptions, groupOptions]
  );

  const requesterOptions = useMemo<TRequesterCheckOptions>(
    () => [
      ...groups.map(({ group }) => ({
        value: toRequesterCheckValue(AutoApprovalApproverType.Group, group.id),
        label: group.name,
        subtitle: "组",
        kind: AutoApprovalApproverType.Group
      })),
      ...members.map((member) => ({
        value: toRequesterCheckValue(AutoApprovalApproverType.User, member.user.id),
        label: getMemberLabel(member),
        subtitle: member.user.username,
        kind: AutoApprovalApproverType.User
      }))
    ],
    [members, groups]
  );

  const memberById = useMemo(
    () => new Map(members.map((member) => [member.user.id, member] as const)),
    [members]
  );

  const groupById = useMemo(
    () => new Map(groups.map(({ group }) => [group.id, group] as const)),
    [groups]
  );

  // policies only return ids for groups (and for change policy approvers), so labels have to be
  // resolved against the loaded project members and groups
  const resolveApproverOption = useCallback(
    (option: ApproverOptionData): ApproverOptionData => {
      if (!option.id) return option;

      if (option.type === ApproverType.Group) {
        const group = groupById.get(option.id);
        return group ? { ...option, name: group.name } : option;
      }

      const member = memberById.get(option.id);
      return member
        ? {
            ...option,
            name: getMemberLabel(member),
            memberEmail: member.user.username,
            isOrgMembershipActive: member.user.isOrgMembershipActive
          }
        : option;
    },
    [memberById, groupById]
  );

  const splitSelectedApprovers = (selected: readonly ApproverOptionData[]) => ({
    users: selected
      .filter((option) => option.type === ApproverType.User)
      .map((option) => ({
        type: ApproverType.User as const,
        id: option.id,
        username: option.username,
        name: option.name,
        isOrgMembershipActive: option.isOrgMembershipActive
      })),
    groups: selected
      .filter((option) => option.type === ApproverType.Group)
      .filter(hasOptionId)
      .map((option) => ({
        type: ApproverType.Group as const,
        id: option.id,
        name: option.name
      }))
  });

  const bypasserMemberOptions = useMemo(
    () =>
      members.map((member) => ({
        id: member.user.id,
        type: BypasserType.User,
        name: getMemberLabel(member),
        memberEmail: member.user.username,
        isOrgMembershipActive: member.user.isOrgMembershipActive
      })),
    [members]
  );

  const bypasserGroupOptions = useMemo(
    () =>
      groups?.map(({ group }) => ({
        id: group.id,
        type: BypasserType.Group,
        name: group.name
      })),
    [groups]
  );

  const bypasserOptions = useMemo<ApproverOptionData[]>(
    () => [...bypasserMemberOptions, ...(bypasserGroupOptions ?? [])],
    [bypasserMemberOptions, bypasserGroupOptions]
  );

  const splitSelectedBypassers = (selected: readonly ApproverOptionData[]) => ({
    users: selected
      .filter((option) => option.type === BypasserType.User)
      .map((option) => ({
        type: BypasserType.User as const,
        id: option.id,
        username: option.username,
        name: option.name,
        isOrgMembershipActive: option.isOrgMembershipActive
      })),
    groups: selected
      .filter((option) => option.type === BypasserType.Group)
      .filter(hasOptionId)
      .map((option) => ({
        type: BypasserType.Group as const,
        id: option.id,
        name: option.name
      }))
  });

  const selectedPolicyApprovers: ApproverOptionData[] = [
    ...(formUserApprovers ?? []),
    ...(formGroupApprovers ?? [])
  ].map(resolveApproverOption);
  const updatePolicyApprovers = (newValue: readonly ApproverOptionData[]) => {
    const { users, groups: selectedGroups } = splitSelectedApprovers(newValue);
    setValue("userApprovers", users, { shouldDirty: true });
    setValue("groupApprovers", selectedGroups, { shouldDirty: true });
    trigger(["userApprovers", "groupApprovers"]);
  };

  const selectedPolicyBypassers: ApproverOptionData[] = [
    ...(formUserBypassers ?? []),
    ...(formGroupBypassers ?? [])
  ].map(resolveApproverOption);
  const updatePolicyBypassers = (newValue: readonly ApproverOptionData[]) => {
    const { users, groups: selectedGroups } = splitSelectedBypassers(newValue);
    setValue("userBypassers", users, { shouldDirty: true });
    setValue("groupBypassers", selectedGroups, { shouldDirty: true });
    trigger(["userBypassers", "groupBypassers"]);
  };

  const handleDragStart = (_: React.DragEvent, index: number) => {
    setDraggedItem(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverItem(index);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();

    if (draggedItem === null || dragOverItem === null || draggedItem === dragOverItem) {
      setDraggedItem(null);
      setDragOverItem(null);
      return;
    }

    sequenceApproversFieldArray.move(draggedItem, dragOverItem);

    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleReorderKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === "ArrowUp" && index > 0) {
      event.preventDefault();
      sequenceApproversFieldArray.move(index, index - 1);
    }

    if (event.key === "ArrowDown" && index < sequenceApproversFieldArray.fields.length - 1) {
      event.preventDefault();
      sequenceApproversFieldArray.move(index, index + 1);
    }
  };

  const renderApproverSelect = (index: number) => {
    const selectedOptions: ApproverOptionData[] = [
      ...(watch(`sequenceApprovers.${index}.user`) ?? []),
      ...(watch(`sequenceApprovers.${index}.group`) ?? [])
    ].map(resolveApproverOption);
    const updateSelectedOptions = (newValue: readonly ApproverOptionData[]) => {
      const { users, groups: selectedGroups } = splitSelectedApprovers(newValue);
      setValue(`sequenceApprovers.${index}.user`, users, {
        shouldDirty: true,
        shouldValidate: true
      });
      setValue(`sequenceApprovers.${index}.group`, selectedGroups, { shouldDirty: true });
      trigger([`sequenceApprovers.${index}.user`, `sequenceApprovers.${index}.group`]);
    };

    return (
      <Combobox
        multiple
        aria-label={`步骤 ${index + 1} 的审批人`}
        placeholder="选择审批人或输入成员邮箱..."
        options={approverOptions}
        getOptionValue={getApproverOptionValue}
        getOptionLabel={getApproverOptionLabel}
        getOptionKeywords={getApproverOptionKeywords}
        renderOption={renderApproverOption}
        isOptionDisabled={(option) =>
          option.type === ApproverType.User && option.isOrgMembershipActive === false
        }
        value={selectedOptions}
        onValueChange={updateSelectedOptions}
        creation={{
          isValid: (input, { options, selectedOptions: selected }) =>
            canAddMemberEmail(input, [...selected, ...options]),
          isDuplicate: () => false,
          formatLabel: (input) =>
            formatMemberEmailCreateLabel(input, [...selectedOptions, ...approverOptions]),
          emptyLabel: MEMBER_EMAIL_HINT,
          onCreate: (input) =>
            updateSelectedOptions([
              ...selectedOptions,
              getManualMemberOption(input, ApproverType.User)
            ])
        }}
        isError={Boolean(
          errors.sequenceApprovers?.[index]?.user || errors.sequenceApprovers?.[index]?.group
        )}
      />
    );
  };

  const renderMinApprovals = (index: number, inputClassName: string) => (
    <Controller
      control={control}
      name={`sequenceApprovers.${index}.approvals` as const}
      defaultValue={1}
      render={({ field }) => (
        <>
          <Input
            {...field}
            type="number"
            min={1}
            className={inputClassName}
            isError={Boolean(errors.sequenceApprovers?.[index]?.approvals)}
            onChange={(val) => field.onChange(parseInt(val.target.value, 10))}
          />
          <FieldError errors={[errors.sequenceApprovers?.[index]?.approvals]} />
        </>
      )}
    />
  );

  const requireJustificationField = (
    <Controller
      control={control}
      name="requireJustification"
      render={({ field: { value, onChange } }) => (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldTitle>要求填写理由</FieldTitle>
            <FieldDescription>
              请求人必须填写说明，解释为何需要访问权限
            </FieldDescription>
          </FieldContent>
          <Toggle
            id="require-justification"
            aria-label="要求填写理由"
            variant="project"
            checked={value ?? false}
            onCheckedChange={onChange}
          />
        </Field>
      )}
    />
  );

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className="flex flex-1 flex-col overflow-hidden"
    >
      <div className="relative flex thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
        {hasApproverOptionsError && (
          <Alert variant="danger">
            <CircleAlertIcon />
            <AlertTitle>无法加载所有审批人建议</AlertTitle>
            <AlertDescription>
              <span>您可以输入准确的项目成员邮箱或重试。</span>
              <Button
                size="xs"
                variant="danger"
                type="button"
                isPending={isRetryingApproverOptions}
                isDisabled={isRetryingApproverOptions}
                onClick={onRetryApproverOptions}
              >
                <RefreshCwIcon />
                重试
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <Controller
          control={control}
          name="policyType"
          defaultValue={initialPolicyType ?? PolicyType.ChangePolicy}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                策略类型
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InfoIcon />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    变更策略用于管控指定环境和密钥路径内的密钥变更；访问策略允许权限不足的用户申请访问指定环境和密钥路径。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <FieldContent>
                <Combobox
                  modal
                  isClearable={false}
                  aria-label="策略类型"
                  options={Object.values(PolicyType)}
                  value={value ?? null}
                  onValueChange={(policyType) => {
                    onChange(policyType);
                    resetField("secretPath");
                  }}
                  getOptionValue={(policyType) => policyType}
                  getOptionLabel={(policyType) => policyDetails[policyType].name}
                  placeholder="选择策略类型"
                  searchPlaceholder="搜索策略类型..."
                  searchAriaLabel="Search policy types"
                  isDisabled={isEditMode}
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>策略名称</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  value={field.value || ""}
                  placeholder="例如 生产环境审批"
                  suggestedValue={suggestedName}
                  isError={Boolean(error)}
                  autoComplete="off"
                  name="policy-name"
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="secretPath"
          defaultValue="/"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                密钥路径
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InfoIcon />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    密钥路径支持 glob 模式。使用 * 匹配单级路径，使用 ** 匹配所有嵌套层级。例如：/** 匹配所有路径，/services/* 匹配直接子路径。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <FieldContent>
                <SecretPathInput
                  name={field.name}
                  onBlur={field.onBlur}
                  value={field.value || ""}
                  onChange={field.onChange}
                  environment={formEnvironments?.[0]?.slug || ""}
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="environments"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel>环境</FieldLabel>
              <FieldContent>
                <Combobox
                  multiple
                  modal
                  aria-label="环境"
                  value={value}
                  onValueChange={onChange}
                  placeholder="选择环境..."
                  searchPlaceholder="搜索环境..."
                  searchAriaLabel="Search environments"
                  options={availableEnvironments}
                  getOptionValue={(option) => option.slug}
                  getOptionLabel={(option) => option.name}
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        {isAccessPolicyType && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] items-start gap-3">
            <Controller
              control={control}
              name="maxTimePeriod"
              render={({ field, fieldState: { error } }) => (
                <Field className="flex-1">
                  <FieldLabel>
                    最长时间段
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        用户可请求访问的最长时长。例如：1h、3w、30d
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      value={field.value || ""}
                      placeholder="永久"
                      isError={Boolean(error)}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="requestExpirationTime"
              render={({ field, fieldState: { error } }) => (
                <Field className="flex-1">
                  <FieldLabel>
                    请求过期时间
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        未审批请求过期前的时长。例如：1h、3d、72h
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      value={field.value || ""}
                      placeholder="永不过期"
                      isError={Boolean(error)}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
          </div>
        )}
        {!isAccessPolicyType && (
          <Controller
            control={control}
            name="approvals"
            defaultValue={1}
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>所需最少审批数</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    type="number"
                    min={1}
                    isError={Boolean(error)}
                    onChange={(el) => field.onChange(parseInt(el.target.value, 10))}
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
        )}
        {isAccessPolicyType && (
          <>
            <Separator />
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">审批工作流</p>
                <p className="text-xs text-muted">
                  配置此策略下请求的审批方式。
                </p>
              </div>
              <Controller
                control={control}
                name="isDelegated"
                render={({ field: { value, onChange } }) => (
                  <Tabs
                    value={value ? "external" : "infisical"}
                    onValueChange={(next) => handleWorkflowChange(next === "external", onChange)}
                  >
                    <TabsList variant="filled" className="w-full" aria-label="审批工作流">
                      <TabsTrigger value="infisical">Infisical</TabsTrigger>
                      <TabsTrigger value="external" disabled={isLegacyApprovalPolicy}>
                        外部审批系统
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}
              />
              <p className="text-xs text-muted">{getWorkflowDescription()}</p>
            </div>
          </>
        )}
        {isDelegatedMode ? (
          <>
            {requireJustificationField}
            <DelegatedApprovalFields control={control} watch={watch} setValue={setValue} />
          </>
        ) : (
          <>
            <div>
              <p className="text-sm font-medium text-foreground">审批人</p>
              <p className="text-xs text-muted">
                选择具有读取权限的成员或用户组，或输入精确的项目成员邮箱。
              </p>
            </div>
            {isAccessPolicyType ? (
              <>
                {sequenceApproversFieldArray.fields.length === 1 ? (
                  <div className="flex items-start gap-3">
                    <Field className="min-w-0 flex-1">
                      <FieldLabel>审批人</FieldLabel>
                      <FieldContent>
                        {renderApproverSelect(0)}
                        <FieldError
                          errors={[
                            errors.sequenceApprovers?.[0]?.user,
                            errors.sequenceApprovers?.[0]?.group
                          ]}
                        />
                      </FieldContent>
                    </Field>
                    <Field className="w-28">
                      <FieldLabel>最少审批数</FieldLabel>
                      <FieldContent>{renderMinApprovals(0, "h-9 w-full")}</FieldContent>
                    </Field>
                  </div>
                ) : (
                  <ItemGroup className="max-h-[12rem] thin-scrollbar shrink-0 gap-0 overflow-y-auto rounded-lg border border-border bg-container">
                    {sequenceApproversFieldArray.fields.map((el, index) => (
                      <Fragment key={el.id}>
                        {index > 0 && <ItemSeparator className="m-0" />}
                        <Item
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={handleDrop}
                          className={twMerge(
                            "rounded-none border-0",
                            dragOverItem === index && "bg-container-hover",
                            draggedItem === index && "opacity-50"
                          )}
                        >
                          <ItemMedia>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <IconButton
                                  type="button"
                                  draggable
                                  aria-label={`调整步骤 ${index + 1} 的顺序`}
                                  variant="ghost-muted"
                                  size="xs"
                                  onDragStart={(e) => handleDragStart(e, index)}
                                  onDragEnd={handleDragEnd}
                                  onKeyDown={(event) => handleReorderKeyDown(event, index)}
                                  className="cursor-move"
                                >
                                  <GripVerticalIcon />
                                </IconButton>
                              </TooltipTrigger>
                              <TooltipContent>拖动或使用方向键重新排序</TooltipContent>
                            </Tooltip>
                            <Badge variant="neutral">步骤 {index + 1}</Badge>
                          </ItemMedia>
                          <ItemContent className="min-w-0">
                            {renderApproverSelect(index)}
                            <FieldError
                              errors={[
                                errors.sequenceApprovers?.[index]?.user,
                                errors.sequenceApprovers?.[index]?.group
                              ]}
                            />
                          </ItemContent>
                          <ItemActions>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-muted">最小</span>
                              {renderMinApprovals(index, "h-8 w-14")}
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <IconButton
                                  aria-label="移除步骤"
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => sequenceApproversFieldArray.remove(index)}
                                  className="text-danger hover:text-danger"
                                >
                                  <Trash2Icon />
                                </IconButton>
                              </TooltipTrigger>
                              <TooltipContent>移除步骤</TooltipContent>
                            </Tooltip>
                          </ItemActions>
                        </Item>
                      </Fragment>
                    ))}
                  </ItemGroup>
                )}
                <div>
                  <Button
                    size="xs"
                    variant="outline"
                    type="button"
                    onClick={() =>
                      sequenceApproversFieldArray.append({
                        approvals: 1,
                        user: [],
                        group: []
                      })
                    }
                  >
                    <PlusIcon />
                    添加步骤
                  </Button>
                  <FieldError errors={[errors.sequenceApprovers]} />
                </div>
              </>
            ) : (
              <Field>
                <FieldLabel>审批人</FieldLabel>
                <FieldContent>
                  <Combobox
                    multiple
                    aria-label="审批人"
                    placeholder="选择审批人或输入成员邮箱..."
                    options={approverOptions}
                    getOptionValue={getApproverOptionValue}
                    getOptionLabel={getApproverOptionLabel}
                    getOptionKeywords={getApproverOptionKeywords}
                    renderOption={renderApproverOption}
                    isOptionDisabled={(option) =>
                      option.type === ApproverType.User && option.isOrgMembershipActive === false
                    }
                    value={selectedPolicyApprovers}
                    onValueChange={updatePolicyApprovers}
                    creation={{
                      isValid: (input, { options, selectedOptions }) =>
                        canAddMemberEmail(input, [...selectedOptions, ...options]),
                      isDuplicate: () => false,
                      formatLabel: (input) =>
                        formatMemberEmailCreateLabel(input, [
                          ...selectedPolicyApprovers,
                          ...approverOptions
                        ]),
                      emptyLabel: MEMBER_EMAIL_HINT,
                      onCreate: (input) =>
                        updatePolicyApprovers([
                          ...selectedPolicyApprovers,
                          getManualMemberOption(input, ApproverType.User)
                        ])
                    }}
                    isError={Boolean(errors.userApprovers || errors.groupApprovers)}
                  />
                  <FieldError errors={[errors.userApprovers, errors.groupApprovers]} />
                </FieldContent>
              </Field>
            )}
            <Controller
              control={control}
              name="allowedSelfApprovals"
              defaultValue
              render={({ field: { value, onChange } }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>自我审批</FieldTitle>
                    <FieldDescription>
                      允许审批人审核自己的请求
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id="self-approvals"
                    aria-label="允许自行审批"
                    variant="project"
                    checked={value}
                    onCheckedChange={onChange}
                  />
                </Field>
              )}
            />
            {!isAccessPolicyType && (
              <Controller
                control={control}
                name="enforceOnSecretImports"
                render={({ field: { value, onChange } }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>要求对导入的密钥进行审批</FieldTitle>
                      <FieldDescription>
                        从该项目导入到此路径的密钥需要审批才能更改其值。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="enforce-import-replication"
                      aria-label="要求对导入的密钥进行审批"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                )}
              />
            )}
            {!isAccessPolicyType && (
              <Controller
                control={control}
                name="bypassForMachineIdentities"
                render={({ field: { value, onChange } }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>对机器身份跳过审批</FieldTitle>
                      <FieldDescription>
                        启用后，机器身份无需审批即可修改密钥
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="bypass-machine-identities"
                      aria-label="对机器身份跳过审批"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                )}
              />
            )}
            <Controller
              control={control}
              name="enforcementLevel"
              defaultValue={EnforcementLevel.Hard}
              render={({ field: { value, onChange } }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>绕过审批</FieldTitle>
                    <FieldDescription>
                      允许特定用户在应急情况下绕过策略
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id="bypass-approvals"
                    aria-label="允许绕过审批"
                    variant="project"
                    checked={value === EnforcementLevel.Soft}
                    onCheckedChange={(v) =>
                      onChange(v ? EnforcementLevel.Soft : EnforcementLevel.Hard)
                    }
                  />
                </Field>
              )}
            />
            {enforcementLevel === EnforcementLevel.Soft && (
              <>
                <Field>
                  <FieldLabel>绕过者</FieldLabel>
                  <FieldContent>
                    <Combobox
                      multiple
                      aria-label="绕过者"
                      placeholder="选择绕过人员或输入成员邮箱..."
                      options={bypasserOptions}
                      getOptionValue={getApproverOptionValue}
                      getOptionLabel={getApproverOptionLabel}
                      getOptionKeywords={getApproverOptionKeywords}
                      renderOption={renderApproverOption}
                      isOptionDisabled={(option) =>
                        option.type === BypasserType.User && option.isOrgMembershipActive === false
                      }
                      value={selectedPolicyBypassers}
                      onValueChange={updatePolicyBypassers}
                      creation={{
                        isValid: (input, { options, selectedOptions }) =>
                          canAddMemberEmail(input, [...selectedOptions, ...options]),
                        isDuplicate: () => false,
                        formatLabel: (input) =>
                          formatMemberEmailCreateLabel(input, [
                            ...selectedPolicyBypassers,
                            ...bypasserOptions
                          ]),
                        emptyLabel: MEMBER_EMAIL_HINT,
                        onCreate: (input) =>
                          updatePolicyBypassers([
                            ...selectedPolicyBypassers,
                            getManualMemberOption(input, BypasserType.User)
                          ])
                      }}
                      isError={Boolean(errors.userBypassers || errors.groupBypassers)}
                    />
                    <FieldError errors={[errors.userBypassers, errors.groupBypassers]} />
                  </FieldContent>
                </Field>

                {bypasserCount <= 0 && (
                  <Alert variant="warning">
                    <TriangleAlertIcon />
                    <AlertDescription>
                      {isAccessPolicyType && allowedSelfApprovals === false
                        ? "自我审批已关闭，因此在您选择可绕过人员之前，任何人都无法绕过此策略。"
                        : "如果不选择特定用户或用户组，将允许任何人绕过此策略。"}
                    </AlertDescription>
                  </Alert>
                )}
              </>
            )}
            {!isAccessPolicyType && (
              <>
                <Separator />
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>自动审批</FieldTitle>
                    <FieldDescription>
                      当请求满足某条规则的所有条件时自动批准。未通过的请求将转交上述审批人处理，且绕过设置对其仍然有效。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id="auto-approval"
                    aria-label="自动审批"
                    variant="project"
                    checked={isAutoApprovalOn}
                    onCheckedChange={setIsAutoApprovalOn}
                  />
                </Field>
                {isAutoApprovalOn && (
                  <>
                    <AutoApprovalBuilder
                      source={autoApprovalSource}
                      draft={autoApprovalDraft}
                      onChange={setAutoApprovalDraft}
                      showErrors={showAutoApprovalErrors}
                      requesterOptions={requesterOptions}
                      fieldsDescription="Fields on the change request form, such as a Jira ticket. Rules check what requesters enter."
                      emptyRulesText="No rules added. Every request waits for the approvers above."
                    />
                    <Alert>
                      <InfoIcon />
                      <AlertDescription>
                        自动审批仅批准变更请求，但不会自动合并。请求者需在就绪后自行合并。
                      </AlertDescription>
                    </Alert>
                  </>
                )}
              </>
            )}
            {isAccessPolicyType && requireJustificationField}
          </>
        )}
      </div>
      <AlertDialog
        open={Boolean(directImports)}
        onOpenChange={(open) => {
          if (open) return;
          setDirectImports(null);
          onToggle(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <TriangleAlertIcon className="text-warning" />
            </AlertDialogMedia>
            <AlertDialogTitle>重建忽略此策略的导入</AlertDialogTitle>
            <AlertDialogDescription>
              策略已保存。{" "}
              {directImports?.length === 1
                ? "此导入直接从源读取数据"
                : `这些 ${directImports?.length} 导入直接从其源读取`}
              ，因此对其值的更改将无需审批。请将其重新创建为遵循审批策略的导入项，并在新导入项的首个变更请求合并后删除旧项。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="flex max-h-60 flex-col overflow-y-auto rounded-md border border-border text-sm">
            {directImports?.map((secretImport) => (
              <li
                key={secretImport.id}
                className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2 last:border-b-0"
              >
                <Badge variant="neutral">{secretImport.environment.name}</Badge>
                <span className="font-mono text-xs">{secretImport.secretPath}</span>
                <span className="text-muted">导入</span>
                <Badge variant="neutral">{secretImport.sourceEnvironment.name}</Badge>
                <span className="font-mono text-xs">{secretImport.sourceSecretPath}</span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogAction variant="project">完成</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SheetFooter className="justify-end border-t">
        <Button onClick={onRequestClose} variant="outline" type="button" isDisabled={isSubmitting}>
          关闭
        </Button>
        <Button type="submit" variant="project" isPending={isSubmitting} isDisabled={isSubmitting}>
          {isEditMode ? "更新策略" : "添加策略"}
        </Button>
      </SheetFooter>
    </form>
  );
};

export const AccessPolicyForm = ({ isOpen, onToggle, editValues, ...props }: Props) => {
  const isEditMode = Boolean(editValues);
  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const closeSheet = useCallback(() => {
    setIsDirty(false);
    setIsSubmitting(false);
    onToggle(false);
  }, [onToggle]);

  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: closeSheet });

  const handleSheetOpenChange = (open: boolean) => {
    if (!open) {
      if (!isSubmitting) requestDiscard();
      return;
    }

    onToggle(true);
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleSheetOpenChange}>
        <SheetContent className="flex h-full flex-col gap-y-0 overflow-y-auto sm:max-w-xl">
          <SheetHeader className="border-b">
            <SheetTitle>{isEditMode ? "编辑策略" : "添加策略"}</SheetTitle>
          </SheetHeader>
          <Form
            {...props}
            onToggle={closeSheet}
            editValues={editValues}
            isEditMode={isEditMode}
            onDirtyChange={setIsDirty}
            onSubmittingChange={setIsSubmitting}
            onRequestClose={requestDiscard}
          />
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您未保存的策略更改将会丢失。"
      />
    </>
  );
};

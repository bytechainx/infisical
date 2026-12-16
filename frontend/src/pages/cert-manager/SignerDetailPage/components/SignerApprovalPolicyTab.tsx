import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { PencilIcon, PlusIcon, UsersIcon } from "lucide-react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  PageLoader,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  SignerPermissionActions,
  SignerPermissionSub,
  useSignerPermission
} from "@app/context/SignerPermissionContext";
import { TSignerMember, useGetSignerPolicy, useListSignerMembers } from "@app/hooks/api/signers";

import { EditSignerPolicyModal } from "./EditSignerPolicyModal";

type Props = {
  signerId: string;
  isStandalone?: boolean;
};

type ApproverDisplay = {
  id: string;
  label: string;
  kind: "user" | "group";
};

const labelForMember = (m: TSignerMember): string => {
  if (m.actorUserId) {
    return m.details?.name || m.details?.username || m.details?.email || m.actorUserId;
  }
  if (m.actorGroupId) {
    return m.details?.name || m.details?.slug || m.actorGroupId;
  }
  return m.actorIdentityId ?? "Unknown";
};

const initialsOf = (label: string): string => {
  const trimmed = label.trim();
  if (!trimmed) return "??";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
};

const ApproverAvatar = ({ approver }: { approver: ApproverDisplay }) => (
  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-raised text-[10px] font-medium text-muted ring-1 ring-surface-base">
    {approver.kind === "group" ? <UsersIcon className="h-3 w-3" /> : initialsOf(approver.label)}
  </span>
);

const StepName = ({ name }: { name: string }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setIsTruncated(el.scrollWidth > el.clientWidth);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [name]);

  const label = (
    <span ref={ref} className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
      {name}
    </span>
  );

  if (!isTruncated) return label;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <TooltipContent className="max-w-xs break-words">{name}</TooltipContent>
    </Tooltip>
  );
};

const ApproverStack = ({ approvers }: { approvers: ApproverDisplay[] }) => {
  if (!approvers.length) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex -space-x-2">
          {approvers.map((a) => (
            <ApproverAvatar key={`${a.kind}:${a.id}`} approver={a} />
          ))}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <ul className="space-y-0.5">
          {approvers.map((a) => (
            <li key={`${a.kind}:${a.id}`} className="text-xs">
              {a.label}
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
};

export const SignerApprovalPolicyTab = ({ signerId, isStandalone = false }: Props) => {
  const { data: policy, isLoading } = useGetSignerPolicy(signerId);
  const { permission } = useSignerPermission();
  const canManagePolicy = permission.can(
    SignerPermissionActions.ManagePolicy,
    SignerPermissionSub.Signer
  );
  const users = useListSignerMembers({ signerId, kind: "user" });
  const groups = useListSignerMembers({ signerId, kind: "group" });
  const [isEditOpen, setIsEditOpen] = useState(false);

  const userLabels = useMemo(() => {
    const map = new Map<string, string>();
    (users.data?.memberships ?? []).forEach((m) => {
      if (m.actorUserId) map.set(m.actorUserId, labelForMember(m));
    });
    return map;
  }, [users.data]);

  const groupLabels = useMemo(() => {
    const map = new Map<string, string>();
    (groups.data?.memberships ?? []).forEach((m) => {
      if (m.actorGroupId) map.set(m.actorGroupId, labelForMember(m));
    });
    return map;
  }, [groups.data]);

  if (isLoading) return <PageLoader />;

  const constraints = policy?.constraints;
  const hasSteps = policy?.hasSteps ?? false;

  const resolveApprover = (a: { id: string; type: "user" | "group" }): ApproverDisplay => {
    if (a.type === "user") {
      return {
        id: a.id,
        label: userLabels.get(a.id) ?? `${a.id.slice(0, 8)}…`,
        kind: "user"
      };
    }
    return {
      id: a.id,
      label: groupLabels.get(a.id) ?? `${a.id.slice(0, 8)}…`,
      kind: "group"
    };
  };

  const stepsCount = policy?.steps.length ?? 0;

  const addPolicyButton = (
    <Button
      variant="project"
      isFullWidth={!isStandalone}
      onClick={() => setIsEditOpen(true)}
      isDisabled={!canManagePolicy}
    >
      <PlusIcon />
      添加策略
    </Button>
  );

  const addPolicyAction = canManagePolicy ? (
    addPolicyButton
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={isStandalone ? undefined : "block w-full"}>{addPolicyButton}</span>
      </TooltipTrigger>
      <TooltipContent>需要对此签名者拥有“管理策略”权限。</TooltipContent>
    </Tooltip>
  );

  const unconfiguredBody = isStandalone ? (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>无审批策略</EmptyTitle>
        <EmptyDescription>在添加审批人之前，任意成员均可直接签名。</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>{addPolicyAction}</EmptyContent>
    </Empty>
  ) : (
    addPolicyAction
  );

  return (
    <>
      <Card>
        <CardHeader className={isStandalone ? "border-b" : undefined}>
          <CardTitle className="justify-between">
            {isStandalone ? "审批" : "审批策略"}
            {hasSteps && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    aria-label="编辑策略"
                    variant="ghost"
                    onClick={() => setIsEditOpen(true)}
                    isDisabled={!canManagePolicy}
                  >
                    <PencilIcon />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>编辑策略</TooltipContent>
              </Tooltip>
            )}
          </CardTitle>
          <CardDescription>控制签名前何时需要审批。</CardDescription>
        </CardHeader>
        <CardContent>
          {hasSteps ? (
            <>
              <div className="mb-3 grid grid-cols-2 gap-3">
                <div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="w-fit cursor-help text-[11px] text-muted">最大签名次数</p>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      单次审批可用于签名的次数。留空表示不限制。
                    </TooltipContent>
                  </Tooltip>
                  <p className="mt-0.5 text-xs text-foreground">
                    {constraints?.maxSignings ?? <span className="text-muted">无限</span>}
                  </p>
                </div>
                <div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="w-fit cursor-help text-[11px] text-muted">最大窗口</p>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      请求可申请的最长签名时间窗口。该时间窗口从请求获批之时起计算。
                    </TooltipContent>
                  </Tooltip>
                  <p className="mt-0.5 text-xs text-foreground">
                    {constraints?.maxWindowDuration ?? <span className="text-muted">无限制</span>}
                  </p>
                </div>
              </div>

              <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
                审批步骤
              </div>
              <div>
                {policy?.steps.map((step, idx) => {
                  const approvers = step.approvers.map(resolveApprover);
                  const stepNumber = step.stepNumber ?? idx + 1;
                  const isLast = idx === stepsCount - 1;
                  return (
                    <div key={stepNumber} className="flex gap-2">
                      <div className="flex flex-col items-center">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface-raised text-[10px] font-medium text-muted">
                          {stepNumber}
                        </span>
                        {!isLast && <span aria-hidden="true" className="w-px flex-1 bg-border" />}
                      </div>
                      <div
                        className={`flex min-w-0 flex-1 items-center gap-2 ${isLast ? "" : "pb-3"}`}
                      >
                        <StepName name={step.name ?? `Step ${stepNumber}`} />
                        <ApproverStack approvers={approvers} />
                        <span className="shrink-0 text-[11px] text-muted">
                          <span className="font-semibold text-foreground">
                            {step.requiredApprovals}
                          </span>{" "}
                          必填
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            unconfiguredBody
          )}
        </CardContent>
      </Card>

      <EditSignerPolicyModal
        isOpen={isEditOpen}
        onOpenChange={setIsEditOpen}
        signerId={signerId}
        existingPolicy={policy}
      />
    </>
  );
};

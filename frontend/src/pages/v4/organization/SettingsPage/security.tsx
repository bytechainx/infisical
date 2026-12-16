import { useMemo, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard, useAutosave } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";

import { MfaEnforcementUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionActions,
  OrgPermissionSsoActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { MfaMethod } from "@app/hooks/api/auth/types";
import type { Organization } from "@app/hooks/api/organization/types";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";

import { useOrgId, useOrgPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { AccessRestricted, orgPermission, RESTRICTED } from "../../access/ui";
import { availableFirst } from "../../components/available-first";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license";
import { useOrgPageScope } from "../../shell/page-scope";

const MFA_METHODS = [
  { value: MfaMethod.EMAIL, label: "邮箱" },
  { value: MfaMethod.TOTP, label: "手机身份验证器" },
  { value: MfaMethod.WEBAUTHN, label: "通行密钥 (WebAuthn)" }
];

const TIME_UNITS = [
  { value: "m", label: "分钟" },
  { value: "h", label: "小时" },
  { value: "d", label: "天" },
  { value: "w", label: "周" }
];

const parseDuration = (duration?: string) => {
  const match = duration?.match(/^(\d+)([mhdw])$/);
  return match ? { amount: match[1], unit: match[2] } : { amount: "30", unit: "d" };
};

const MfaCard = ({ organization, canEdit }: { organization: Organization; canEdit: boolean }) => {
  const org = useV4Adapter("org");
  const updateOrg = org.useUpdateOrganization();
  const { data: entitlements } = useV4Adapter("orgSettings").useEntitlements(organization.id);
  const { data: serverDetails } = useFetchServerStatus();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const isEmailAvailable = serverDetails?.emailConfigured ?? true;
  const enforced = organization.enforceMfa;
  const allowed = organization.allowedMfaMethods;
  const methods = useMemo(() => (allowed?.length ? allowed : [MfaMethod.EMAIL]), [allowed]);
  const stored = useMemo(() => ({ enforced, methods }), [enforced, methods]);
  const { value, save, status, pending } = useAutosave({
    value: stored,
    errorMessage: "无法更新多因素认证。请重试。",
    onSave: async (next) => {
      await updateOrg.mutateAsync({
        orgId: organization.id,
        enforceMfa: next.enforced,
        allowedMfaMethods: next.methods
      });
      saved(
        next.enforced === stored.enforced
          ? "Allowed MFA methods updated"
          : `MFA ${next.enforced ? "enforced" : "no longer enforced"}`
      );
    }
  });
  const gated = (run: () => void) => {
    if (!entitlements?.enforceMfa) {
      openUpgradeGate({
        paywallKey: "organization.org-generic-auth",
        intent: { ...MfaEnforcementUpgradeIntent, isEnterpriseFeature: false }
      });
      return;
    }
    run();
  };
  const enforce = (checked: boolean) => {
    if (checked && !isEmailAvailable && value.methods.includes(MfaMethod.EMAIL)) {
      failed("Remove Email from the allowed methods first. This instance has no SMTP configured.");
      return;
    }
    save({ ...value, enforced: checked });
  };
  return (
    <SettingsCard
      title="多因素认证"
      badges={value.enforced && <Badge tone="ok">已强制执行</Badge>}
      saveStatus={status}
    >
      <Stack gap={16}>
        <Switch
          layout="row"
          label="强制启用 MFA"
          description="成员必须完成双因素验证才能登录。"
          checked={value.enforced}
          disabled={pending}
          disabledReason={canEdit ? undefined : RESTRICTED}
          onCheckedChange={(checked) => gated(() => enforce(checked))}
        />
        {value.enforced && (
          <Field
            label="允许的方法"
            description={
              isEmailAvailable
                ? "成员可从此列表中选择其偏好的方式登录。"
                : "由于此实例未配置 SMTP，邮件功能不可用。"
            }
          >
            <MultiSelect
              label="允许的方法"
              value={value.methods}
              disabled={!canEdit || pending}
              options={availableFirst(
                MFA_METHODS.map((option) => ({
                  ...option,
                  disabled: option.value === MfaMethod.EMAIL && !isEmailAvailable
                }))
              )}
              onChange={(next) => {
                if (!next.length) return;
                gated(() => save({ ...value, methods: next as MfaMethod[] }));
              }}
            />
          </Field>
        )}
      </Stack>
      {upgradeGate}
    </SettingsCard>
  );
};

const SessionLengthCard = ({
  organization,
  canEdit
}: {
  organization: Organization;
  canEdit: boolean;
}) => {
  const updateOrg = useV4Adapter("org").useUpdateOrganization();
  const [stored, setStored] = useState(() => parseDuration(organization.userTokenExpiration));
  const [draft, setDraft] = useState(stored);
  const amount = Number(draft.amount);
  const error =
    Number.isInteger(amount) && amount >= 1 ? undefined : "Enter a whole number of at least 1.";
  const dirty = draft.amount !== stored.amount || draft.unit !== stored.unit;
  return (
    <SettingsCard
      title="会话时长"
      dirty={dirty}
      locked={canEdit ? undefined : RESTRICTED}
      saveDisabledReason={error}
      onDiscard={() => setDraft(stored)}
      onSave={async () => {
        try {
          await updateOrg.mutateAsync({
            orgId: organization.id,
            userTokenExpiration: `${amount}${draft.unit}`
          });
        } catch (err) {
          failed("Failed to update session length", err);
          return;
        }
        setStored(draft);
        saved("Session length updated");
      }}
    >
      <>
        <Field label="在此之后过期" error={error}>
          <Input
            type="number"
            min={1}
            step={1}
            width="sm"
            value={draft.amount}
            invalid={Boolean(error)}
            disabled={!canEdit}
            onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
          />
        </Field>
        <Field label="单位">
          <Select
            label="单位"
            width="sm"
            value={draft.unit}
            disabled={!canEdit}
            options={TIME_UNITS}
            onChange={(unit) => setDraft({ ...draft, unit })}
          />
        </Field>
      </>
    </SettingsCard>
  );
};

export const SecurityTab = () => {
  const scope = useOrgPageScope();
  const orgId = useOrgId();
  const { permission, isPending } = useOrgPermission();
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const canRead = permission.can(OrgPermissionSsoActions.Read, OrgPermissionSubjects.Sso);
  return (
    <Stack gap={24}>
      <PageHeader scope={scope} title="安全" />
      {!isPending && !canRead && (
        <AccessRestricted
          missing={[orgPermission(OrgPermissionSsoActions.Read, OrgPermissionSubjects.Sso)]}
        />
      )}
      {canRead && organization && (
        <>
          <MfaCard
            organization={organization}
            canEdit={permission.can(OrgPermissionSsoActions.Edit, OrgPermissionSubjects.Sso)}
          />
          <SessionLengthCard
            key={organization.userTokenExpiration}
            organization={organization}
            canEdit={permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.Settings)}
          />
        </>
      )}
      {canRead && !organization && <SettingsCard title="多因素认证" loading />}
    </Stack>
  );
};

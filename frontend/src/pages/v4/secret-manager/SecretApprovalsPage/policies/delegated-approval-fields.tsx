import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";

import { EnterpriseAppConnectionsUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { DELEGATED_APPROVAL_DOCS_MAP } from "@app/helpers/delegatedApprovals";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { DelegatedApprovalPolicyType } from "@app/hooks/api/delegatedApprovals/enums";
import type { TDelegatedApprovalOption } from "@app/hooks/api/delegatedApprovals/types";
import { providerMedia } from "@app/pages/v4/components/provider-label";

import { useConnectionCreateAction } from "../../../components/connection-create-action";
import { useV4Adapter } from "../../../data/adapters";
import { UpgradeGate } from "../../../license";
import type { TApprovalPolicyFormSchema } from "./policy-form.schema";

import styles from "./policies.module.css";

const DELEGATED_APPROVAL_APP: Record<DelegatedApprovalPolicyType, AppConnection> = {
  [DelegatedApprovalPolicyType.ServiceNow]: AppConnection.ServiceNow
};

const ConnectionField = ({
  option,
  projectId
}: {
  option: TDelegatedApprovalOption;
  projectId: string;
}) => {
  const { control, setValue } = useFormContext<TApprovalPolicyFormSchema>();
  const { data: connections = [], isPending } = useV4Adapter("approvalPolicies").useAppConnections(
    option.connection,
    projectId
  );
  const create = useConnectionCreateAction(projectId, {
    app: option.connection,
    onCreated: (connection) =>
      setValue("delegatedApproval.connectionId", connection.id, {
        shouldDirty: true,
        shouldValidate: true
      })
  });
  const pickable = [
    ...connections,
    ...create.created.filter(({ id }) => !connections.some((entry) => entry.id === id))
  ];
  return (
    <>
      <Controller
        control={control}
        name="delegatedApproval.connectionId"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field
            label="应用连接"
            help={
              <DocumentationLink
                href={DELEGATED_APPROVAL_DOCS_MAP[option.type].connection}
                subject={`${APP_CONNECTION_MAP[option.connection].name} app connections`}
              />
            }
            description={
              !isPending && !pickable.length && !create.footer
                ? `您无权访问任何 ${APP_CONNECTION_MAP[option.connection].name} 连接。请联系管理员创建一个连接。`
                : value && `Infisical 使用此连接向 ${option.name} 发送请求。`
            }
            error={error?.message}
            wide
          >
            <Combobox
              label="应用连接"
              placeholder="选择应用连接"
              loading={isPending}
              invalid={Boolean(error)}
              value={value ?? ""}
              options={pickable.map((connection) => ({
                value: connection.id,
                label: connection.name
              }))}
              footer={create.footer}
              onChange={onChange}
            />
          </Field>
        )}
      />
      {create.sheet}
    </>
  );
};

export const DelegatedApprovalFields = ({
  projectId,
  enterpriseAppConnections
}: {
  projectId: string;
  enterpriseAppConnections: boolean;
}) => {
  const { control, setValue } = useFormContext<TApprovalPolicyFormSchema>();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const { data: options = [], isPending } = useV4Adapter(
    "approvalPolicies"
  ).useDelegatedApprovalOptions({ enabled: true });
  const selectedType = useWatch({ control, name: "delegatedApproval.type" });
  const selected = options.find((option) => option.type === selectedType);

  return (
    <Stack gap={16}>
      <Controller
        control={control}
        name="delegatedApproval.type"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field label="提供商" error={error?.message} wide>
            <Combobox
              label="提供商"
              placeholder="选择提供商"
              value={value ?? ""}
              loading={isPending}
              invalid={Boolean(error)}
              options={options.map((option) => ({
                value: option.type,
                label: option.name,
                media: providerMedia("app-connection", DELEGATED_APPROVAL_APP[option.type])
              }))}
              onChange={(type) => {
                const option = options.find((entry) => entry.type === type);
                if (!option) return;
                if (APP_CONNECTION_MAP[option.connection].enterprise && !enterpriseAppConnections) {
                  setUpgradeOpen(true);
                  return;
                }
                onChange(option.type);
                setValue("delegatedApproval.connectionId", undefined, { shouldDirty: true });
              }}
            />
          </Field>
        )}
      />
      {selected ? (
        <ConnectionField key={selected.type} option={selected} projectId={projectId} />
      ) : (
        <Field label="应用连接" description="请先选择提供程序。" wide>
          <Combobox
            label="应用连接"
            placeholder="选择应用连接"
            options={[]}
            disabled
          />
        </Field>
      )}
      {selected && (
        <Stack gap={4}>
          <Inline gap={8}>
            <span className={styles.groupLabel}>{selected.name} 设置</span>
            <DocumentationLink
              href={DELEGATED_APPROVAL_DOCS_MAP[selected.type].setup}
              subject={`${selected.name} setup`}
            />
          </Inline>
          <span className={styles.secondary}>
            安装 Infisical {selected.name} 应用后再继续，因此 {selected.name} 可用作外部审批系统。
          </span>
        </Stack>
      )}
      <UpgradeGate
        intent={EnterpriseAppConnectionsUpgradeIntent}
        paywallKey="secret-manager.approval-policy-external-approval"
        isOpen={upgradeOpen}
        onOpenChange={setUpgradeOpen}
      />
    </Stack>
  );
};

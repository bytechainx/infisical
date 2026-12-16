import { AuditLogEventClassesForm } from "@app/components/auditLogSettings";
import {
  OrgPermissionAuditLogsActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { withPermission } from "@app/hoc";
import { useScopeVariant } from "@app/hooks";
import { useGetOrgAuditLogSettings, useUpdateOrgAuditLogSettings } from "@app/hooks/api";

export const AuditLogSettingsTab = withPermission(
  () => {
    const { currentOrg } = useOrganization();
    const { permission } = useOrgPermission();
    const scopeVariant = useScopeVariant();
    const canEdit = permission.can(
      OrgPermissionAuditLogsActions.Edit,
      OrgPermissionSubjects.AuditLogs
    );

    const { data: settings, isPending, isError } = useGetOrgAuditLogSettings(currentOrg.id);
    const { mutateAsync: updateSettings, isPending: isSaving } = useUpdateOrgAuditLogSettings(
      currentOrg.id
    );

    return (
      <AuditLogEventClassesForm
        title="事件类别"
        description="选择要记录的组织级事件类别。每个项目对其自身事件均有独立设置。"
        settings={settings}
        isPending={isPending}
        isError={isError}
        isSaving={isSaving}
        canEdit={canEdit}
        readOnlyMessage="You need the Edit permission on Audit Logs to change these settings."
        variant={scopeVariant}
        paywallKey="organization.audit-log-settings"
        onSave={(eventClasses) => updateSettings({ eventClasses })}
      />
    );
  },
  {
    action: OrgPermissionAuditLogsActions.Read,
    subject: OrgPermissionSubjects.AuditLogs,
    accessRestrictedMode: "dialog"
  }
);

import { AuditLogEventClassesForm } from "@app/components/auditLogSettings";
import {
  ProjectPermissionAuditLogsActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { getProjectTitle, isOrgScopedProduct } from "@app/helpers/project";
import { useScopeVariant } from "@app/hooks";
import { useGetProjectAuditLogSettings, useUpdateProjectAuditLogSettings } from "@app/hooks/api";

export const AuditLogEventClassesSection = () => {
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const scopeVariant = useScopeVariant();
  const canEdit = permission.can(
    ProjectPermissionAuditLogsActions.Edit,
    ProjectPermissionSub.AuditLogs
  );

  const { data: settings, isPending, isError } = useGetProjectAuditLogSettings(currentProject.id);
  const { mutateAsync: updateSettings, isPending: isSaving } = useUpdateProjectAuditLogSettings();

  return (
    <AuditLogEventClassesForm
      title="事件类别"
      description={
        isOrgScopedProduct(currentProject.type)
          ? `选择要记录哪些类型的 ${getProjectTitle(currentProject.type)} 事件。`
          : "选择此项目记录的事件类别。"
      }
      settings={settings}
      isPending={isPending}
      isError={isError}
      isSaving={isSaving}
      canEdit={canEdit}
      readOnlyMessage="You need the Edit permission on Audit Logs to change these settings."
      variant={scopeVariant}
      paywallKey="project.audit-log-settings"
      onSave={(eventClasses) => updateSettings({ projectId: currentProject.id, eventClasses })}
    />
  );
};

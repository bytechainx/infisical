import { TrashIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import { DeleteSecretScanningDataSourceModal } from "@app/components/secret-scanning/DeleteSecretScanningDataSourceModal";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import { ProjectPermissionSub, useProjectPermission } from "@app/context";
import { ProjectPermissionSecretScanningDataSourceActions } from "@app/context/ProjectPermissionContext/types";
import {
  doesDataSourceSupportDiscovery,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { usePopUp } from "@app/hooks";
import { AlertResourceType } from "@app/hooks/api/alerts";
import {
  TSecretScanningDataSource,
  TUpdateSecretScanningDataSourceDTO,
  useUpdateSecretScanningDataSource
} from "@app/hooks/api/secretScanningV2";
import { AlertAction } from "@app/views/Alerts";

import { DataSourceConfigDisplay } from "./DataSourceConfigDisplay";
import { DataSourceDetailsCard } from "./DataSourceDetailsCard";

type TScanToggleUpdate = Pick<
  TUpdateSecretScanningDataSourceDTO,
  "isHistoricalScanEnabled" | "isScanNewCommitsEnabled" | "isDiscoveryEnabled" | "config"
>;

type TScanToggle = {
  name: string;
  label: string;
  description: string;
  isEnabled: boolean;
  isDisabled?: boolean;
  toUpdate: (isEnabled: boolean) => TScanToggleUpdate;
};

type Props = {
  dataSource: TSecretScanningDataSource;
  onDeleted: () => void;
};

export const SecretScanningDataSourceSettings = ({ dataSource, onDeleted }: Props) => {
  const { permission } = useProjectPermission();
  const canEdit = permission.can(
    ProjectPermissionSecretScanningDataSourceActions.Edit,
    ProjectPermissionSub.SecretScanningDataSources
  );

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["deleteDataSource"] as const);

  const updateDataSource = useUpdateSecretScanningDataSource();

  const { name: platform } = SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type];
  const { pluralNoun, pluralTitle } = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const supportsDiscovery = doesDataSourceSupportDiscovery(dataSource);

  const handleToggle = async (
    { label, toUpdate }: Pick<TScanToggle, "label" | "toUpdate">,
    isEnabled: boolean
  ) => {
    await updateDataSource.mutateAsync({
      dataSourceId: dataSource.id,
      type: dataSource.type,
      projectId: dataSource.projectId,
      ...toUpdate(isEnabled)
    });

    createNotification({
      text: `${label} ${isEnabled ? "enabled" : "disabled"}`,
      type: "success"
    });
  };

  const scanToggles: TScanToggle[] = [
    {
      name: "isScanNewCommitsEnabled",
      label: "扫描新提交",
      description: `在每次新提交时，对新增和现有的 ${pluralNoun} 触发差异扫描。`,
      isEnabled: dataSource.isScanNewCommitsEnabled,
      toUpdate: (isEnabled) => ({ isScanNewCommitsEnabled: isEnabled })
    },
    {
      name: "isScanMergeCommitsEnabled",
      label: "扫描合并提交",
      description:
        "扫描合并提交引入的变更。若关闭此选项，解决合并冲突时所做的变更将不会被扫描。",
      isEnabled: dataSource.config.isScanMergeCommitsEnabled,
      isDisabled: !dataSource.isScanNewCommitsEnabled,
      // An update replaces the whole config, so the rest of it is sent unchanged.
      toUpdate: (isEnabled) => ({
        config: { ...dataSource.config, isScanMergeCommitsEnabled: isEnabled }
      })
    },
    {
      name: "isHistoricalScanEnabled",
      label: "历史扫描",
      description: `在新增的 ${pluralNoun} 启用后，立即扫描其中的现有密钥。`,
      isEnabled: dataSource.isHistoricalScanEnabled,
      toUpdate: (isEnabled) => ({ isHistoricalScanEnabled: isEnabled })
    },
    {
      name: "isDiscoveryEnabled",
      label: `发现新 ${pluralTitle}`,
      isDisabled: !supportsDiscovery,
      description: supportsDiscovery
        ? `自动为添加到 ${platform} 的新 ${pluralNoun} 启用扫描。`
        : "GitLab 仅通过群组 Webhook 报告新项目，因此发现功能需要群组范围的数据源。",
      isEnabled: dataSource.isDiscoveryEnabled,
      toUpdate: (isEnabled) => ({ isDiscoveryEnabled: isEnabled })
    }
  ];

  return (
    <>
      <div className="flex flex-col gap-5">
        <DataSourceDetailsCard dataSource={dataSource} canEdit={canEdit} />

        <Card>
          <CardHeader>
            <CardTitle>扫描中</CardTitle>
            <CardDescription>
              选择哪项 {pluralNoun} 且会扫描提交中的密钥。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <DataSourceConfigDisplay dataSource={dataSource} />
              {scanToggles.map(({ name, label, description, isEnabled, isDisabled, toUpdate }) => (
                <Field key={name} orientation="horizontal" data-disabled={!canEdit || isDisabled}>
                  <FieldContent>
                    <FieldTitle id={`data-source-${name}-title`}>{label}</FieldTitle>
                    <FieldDescription id={`data-source-${name}-help`}>
                      {description}
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id={`data-source-${name}`}
                    variant="ss"
                    checked={isEnabled && !isDisabled}
                    onCheckedChange={(checked) => handleToggle({ label, toUpdate }, checked)}
                    disabled={!canEdit || isDisabled || updateDataSource.isPending}
                    aria-labelledby={`data-source-${name}-title`}
                    aria-describedby={`data-source-${name}-help`}
                  />
                </Field>
              ))}
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>通知</CardTitle>
            <CardDescription>
              选择当扫描以下项时通知谁： {dataSource.name} 找到密钥或失败。
            </CardDescription>
            <CardAction>
              <AlertAction
                resourceType={AlertResourceType.SecretScanning}
                resourceId={dataSource.id}
                projectId={dataSource.projectId}
                renderPermissionGate={(render) => (
                  <ProjectPermissionCan
                    I={ProjectPermissionSecretScanningDataSourceActions.Edit}
                    a={ProjectPermissionSub.SecretScanningDataSources}
                  >
                    {render}
                  </ProjectPermissionCan>
                )}
              />
            </CardAction>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>危险操作区</CardTitle>
            <CardDescription>
              停止扫描 {dataSource.name} 并永久删除其发现记录和扫描历史。在其他数据源中也发现的密钥将保留其在对应数据源中的位置信息。
            </CardDescription>
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionSecretScanningDataSourceActions.Delete}
                a={ProjectPermissionSub.SecretScanningDataSources}
              >
                {(isAllowed) => (
                  <Button
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("deleteDataSource")}
                  >
                    <TrashIcon />
                    删除数据源
                  </Button>
                )}
              </ProjectPermissionCan>
            </CardAction>
          </CardHeader>
        </Card>
      </div>
      <DeleteSecretScanningDataSourceModal
        dataSource={dataSource}
        isOpen={popUp.deleteDataSource.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteDataSource", isOpen)}
        onComplete={onDeleted}
      />
    </>
  );
};

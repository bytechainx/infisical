import { createNotification } from "@app/components/notifications";
import { Alert, AlertDescription, ConfirmationAlertDialog } from "@app/components/v3";
import { SECRET_SCANNING_DATA_SOURCE_MAP } from "@app/helpers/secretScanningV2";
import {
  TSecretScanningDataSource,
  useDeleteSecretScanningDataSource
} from "@app/hooks/api/secretScanningV2";

type Props = {
  dataSource?: TSecretScanningDataSource;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onComplete?: () => void;
};

export const DeleteSecretScanningDataSourceModal = ({
  isOpen,
  onOpenChange,
  dataSource,
  onComplete
}: Props) => {
  const deleteDataSource = useDeleteSecretScanningDataSource();

  if (!dataSource) return null;

  const { id: dataSourceId, name, type, projectId } = dataSource;

  const handleDeleteDataSource = async () => {
    const dataSourceType = SECRET_SCANNING_DATA_SOURCE_MAP[type].name;

    await deleteDataSource.mutateAsync({
      dataSourceId,
      type,
      projectId
    });

    createNotification({
      text: `已成功删除 ${dataSourceType} 数据源`,
      type: "success"
    });

    if (onComplete) onComplete();
    onOpenChange(false);
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除 ${name}？`}
      description={
        <Alert variant="danger" appearance="borderless">
          <AlertDescription>
            此操作将永久删除此数据源的发现结果和扫描历史记录。此操作无法撤销。
          </AlertDescription>
        </Alert>
      }
      confirmKey={name}
      onConfirm={handleDeleteDataSource}
    />
  );
};

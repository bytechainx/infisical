import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { QoveryVariableType, TQoverySync } from "@app/hooks/api/secretSyncs/types/qovery-sync";

type Props = {
  secretSync: TQoverySync;
};

export const QoverySyncOptionsSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { variableType }
  } = secretSync;

  return (
    <Detail>
      <DetailLabel>变量类型</DetailLabel>
      <DetailValue>
        {variableType === QoveryVariableType.Variable
          ? "环境变量"
          : "环境密钥"}
      </DetailValue>
    </Detail>
  );
};

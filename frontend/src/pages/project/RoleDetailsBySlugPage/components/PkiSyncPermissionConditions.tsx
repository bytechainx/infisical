import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const PkiSyncPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.PkiSyncs}
      position={position}
      selectOptions={[
        {
          value: "name",
          label: "同步名称",
          description: "PKI 同步配置的名称"
        }
      ]}
    />
  );
};

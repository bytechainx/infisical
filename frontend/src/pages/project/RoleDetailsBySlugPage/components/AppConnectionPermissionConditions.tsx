import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const AppConnectionPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.AppConnections}
      position={position}
      selectOptions={[
        {
          value: "connectionId",
          label: "连接 ID",
          description: "应用连接的连接标识符"
        }
      ]}
    />
  );
};

import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const PkiTemplatePermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.CertificateTemplates}
      position={position}
      selectOptions={[
        {
          value: "name",
          label: "名称",
          description: "PKI 模板的名称"
        }
      ]}
    />
  );
};

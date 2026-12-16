import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const CertificatePermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.Certificates}
      position={position}
      selectOptions={[
        {
          value: "commonName",
          label: "通用名称",
          description: "证书的通用名称 (CN)"
        },
        {
          value: "altNames",
          label: "使用者备用名称",
          description: "证书的主题备用名称（SANs）"
        },
        {
          value: "serialNumber",
          label: "序列号",
          description: "证书的序列号"
        },
        {
          value: "metadataKey",
          label: "元数据键"
        },
        {
          value: "metadataValue",
          label: "元数据值"
        }
      ]}
    />
  );
};

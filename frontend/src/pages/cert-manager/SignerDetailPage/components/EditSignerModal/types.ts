import { CaType } from "@app/hooks/api/ca/enums";

import { PkiDocsUrls } from "../../../pki-docs-urls";

export type CaGroup = "internal" | "external";
export type CaOption = {
  id: string;
  name: string;
  groupType: CaGroup;
  caType: CaType;
  digicert?: { appConnectionId: string; organizationId: number; productNameId: string };
  adcs?: { appConnectionId: string };
};

export type StepConfig = {
  name: string;
  shortDescription: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightDescription: string;
  docsUrl: string;
};

export const STEPS: StepConfig[] = [
  {
    name: "Basics",
    shortDescription: "Name and description",
    title: "基础",
    subtitle: "简短名称及此签名者的用途。",
    rightLabel: "BASICS",
    rightDescription:
      "Update the signer's name and description so your team can recognize it. Changing these does not affect the certificate.",
    docsUrl: PkiDocsUrls.codeSigning.signers.editBasics
  },
  {
    name: "Certificate",
    shortDescription: "CA and identity",
    title: "证书",
    subtitle: "此签名者所关联的证书。",
    rightLabel: "CERTIFICATE",
    rightDescription:
      "Choose which CA issues the certificate and review its name and validity. Swapping the CA reissues the certificate right away.",
    docsUrl: PkiDocsUrls.codeSigning.signers.editCertificate
  },
  {
    name: "Signing Key",
    shortDescription: "Key storage and algorithm",
    title: "签名密钥",
    subtitle: "签名密钥的存储位置及使用的算法。",
    rightLabel: "SIGNING KEY",
    rightDescription:
      "Changing the key source or algorithm reissues the certificate with a new key. Some CAs require an HSM-backed key.",
    docsUrl: PkiDocsUrls.codeSigning.signers.editCertificate
  }
];

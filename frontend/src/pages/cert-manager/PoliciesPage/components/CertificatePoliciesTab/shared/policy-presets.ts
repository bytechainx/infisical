import {
  ALGORITHM_FAMILIES,
  CertDurationUnit,
  CertExtendedKeyUsageType,
  CertKeyUsageType,
  CertPolicyState,
  CertSanInclude,
  CertSubjectAlternativeNameType,
  CertSubjectAttributeInclude,
  CertSubjectAttributeType,
  POLICY_PRESET_IDS,
  type PolicyPresetId
} from "@app/helpers/certificateConstants";

import { PolicyFormData } from ".";

export interface CertificatePolicyPreset {
  readonly id: PolicyPresetId;
  readonly name: string;
  readonly description: string;
  readonly useCase: string;
  readonly formData: Omit<PolicyFormData, "preset" | "allowWildcardCertificates">;
}

export const CERTIFICATE_POLICY_PRESETS: CertificatePolicyPreset[] = [
  {
    id: POLICY_PRESET_IDS.TLS_SERVER,
    name: "TLS Server Certificate",
    description: "适用于 HTTPS 服务和 API 端点的标准 TLS/SSL 服务器证书。",
    useCase: "Web servers, API endpoints, HTTPS services",
    formData: {
      name: "TLS Server Certificate",
      description: "适用于 HTTPS 服务和 API 端点的标准 TLS/SSL 服务器证书。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [CertKeyUsageType.DIGITAL_SIGNATURE, CertKeyUsageType.KEY_ENCIPHERMENT]
      },
      extendedKeyUsages: {
        requiredUsages: [CertExtendedKeyUsageType.SERVER_AUTH],
        optionalUsages: [CertExtendedKeyUsageType.SERVER_AUTH, CertExtendedKeyUsageType.CLIENT_AUTH]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.DNS_NAME,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        },
        {
          type: CertSubjectAlternativeNameType.IP_ADDRESS,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [
          ...ALGORITHM_FAMILIES.ECDSA.signature,
          ...ALGORITHM_FAMILIES.RSA.signature
        ]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.ECDSA.key, ...ALGORITHM_FAMILIES.RSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.TLS_CLIENT,
    name: "TLS Client Certificate",
    description: "用于双向 TLS 身份验证和 API 访问的客户端证书。",
    useCase: "Client authentication, mTLS, API authentication",
    formData: {
      name: "TLS Client Certificate",
      description: "用于双向 TLS 身份验证和 API 访问的客户端证书。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [CertKeyUsageType.DIGITAL_SIGNATURE, CertKeyUsageType.KEY_AGREEMENT]
      },
      extendedKeyUsages: {
        requiredUsages: [CertExtendedKeyUsageType.CLIENT_AUTH],
        optionalUsages: [CertExtendedKeyUsageType.CLIENT_AUTH]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.EMAIL,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        },
        {
          type: CertSubjectAlternativeNameType.DNS_NAME,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.ECDSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.ECDSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.CODE_SIGNING,
    name: "Code Signing Certificate",
    description:
      "用于对软件、可执行文件和软件包进行签名的证书。需要硬件安全模块。",
    useCase: "Software signing, executable authentication, package validation",
    formData: {
      name: "Code Signing Certificate",
      description:
        "用于对软件、可执行文件和软件包进行签名的证书。需要硬件安全模块。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE, CertKeyUsageType.NON_REPUDIATION],
        optionalUsages: [CertKeyUsageType.DIGITAL_SIGNATURE, CertKeyUsageType.NON_REPUDIATION]
      },
      extendedKeyUsages: {
        requiredUsages: [CertExtendedKeyUsageType.CODE_SIGNING],
        optionalUsages: [
          CertExtendedKeyUsageType.CODE_SIGNING,
          CertExtendedKeyUsageType.TIME_STAMPING
        ]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.EMAIL,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.RSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.RSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.DEVICE,
    name: "Device Certificate",
    description:
      "用于 IoT 设备和嵌入式系统认证的证书。符合 IEEE 802.1AR 标准。",
    useCase: "Device authentication, IoT security, embedded systems",
    formData: {
      name: "Device Certificate",
      description:
        "用于 IoT 设备和嵌入式系统认证的证书。符合 IEEE 802.1AR 标准。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [CertKeyUsageType.DIGITAL_SIGNATURE, CertKeyUsageType.KEY_AGREEMENT]
      },
      extendedKeyUsages: {
        requiredUsages: [CertExtendedKeyUsageType.CLIENT_AUTH],
        optionalUsages: [CertExtendedKeyUsageType.CLIENT_AUTH, CertExtendedKeyUsageType.SERVER_AUTH]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.DNS_NAME,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        },
        {
          type: CertSubjectAlternativeNameType.IP_ADDRESS,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.ECDSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.ECDSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.USER,
    name: "User Certificate",
    description:
      "用于用户身份认证与电子邮件签名的个人证书。符合 FIPS 201 PIV 标准。",
    useCase: "Personal authentication, smart cards, email protection",
    formData: {
      name: "User Certificate",
      description:
        "用于用户身份认证与电子邮件签名的个人证书。符合 FIPS 201 PIV 标准。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [
          CertKeyUsageType.DIGITAL_SIGNATURE,
          CertKeyUsageType.KEY_ENCIPHERMENT,
          CertKeyUsageType.KEY_AGREEMENT
        ]
      },
      extendedKeyUsages: {
        requiredUsages: [
          CertExtendedKeyUsageType.CLIENT_AUTH,
          CertExtendedKeyUsageType.EMAIL_PROTECTION
        ],
        optionalUsages: [
          CertExtendedKeyUsageType.CLIENT_AUTH,
          CertExtendedKeyUsageType.EMAIL_PROTECTION
        ]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.EMAIL,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.ECDSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.ECDSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.EMAIL_PROTECTION,
    name: "Email Protection Certificate",
    description: "用于电子邮件加密和数字签名的 S/MIME 证书，符合 RFC 8550 标准。",
    useCase: "Email encryption, digital signing, secure messaging",
    formData: {
      name: "Email Protection Certificate",
      description:
        "用于电子邮件加密和数字签名的 S/MIME 证书，符合 RFC 8550 标准。",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [
          CertKeyUsageType.DIGITAL_SIGNATURE,
          CertKeyUsageType.KEY_ENCIPHERMENT,
          CertKeyUsageType.KEY_AGREEMENT
        ]
      },
      extendedKeyUsages: {
        requiredUsages: [CertExtendedKeyUsageType.EMAIL_PROTECTION],
        optionalUsages: [CertExtendedKeyUsageType.EMAIL_PROTECTION]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.EMAIL,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.RSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.RSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.DUAL_PURPOSE_SERVER,
    name: "Dual-Purpose Server Certificate",
    description:
      "用于同时需要服务器和客户端认证功能的服务的证书",
    useCase: "Microservices, service mesh, dual authentication",
    formData: {
      name: "Dual-Purpose Server Certificate",
      description:
        "用于同时需要服务器和客户端认证功能的服务的证书",
      keyUsages: {
        requiredUsages: [CertKeyUsageType.DIGITAL_SIGNATURE],
        optionalUsages: [
          CertKeyUsageType.DIGITAL_SIGNATURE,
          CertKeyUsageType.KEY_ENCIPHERMENT,
          CertKeyUsageType.KEY_AGREEMENT
        ]
      },
      extendedKeyUsages: {
        requiredUsages: [
          CertExtendedKeyUsageType.SERVER_AUTH,
          CertExtendedKeyUsageType.CLIENT_AUTH
        ],
        optionalUsages: [CertExtendedKeyUsageType.SERVER_AUTH, CertExtendedKeyUsageType.CLIENT_AUTH]
      },
      validity: {
        maxDuration: {
          value: 365,
          unit: CertDurationUnit.DAYS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [
        {
          type: CertSubjectAlternativeNameType.DNS_NAME,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        },
        {
          type: CertSubjectAlternativeNameType.IP_ADDRESS,
          include: CertSanInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      signatureAlgorithm: {
        allowedAlgorithms: [...ALGORITHM_FAMILIES.ECDSA.signature]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.ECDSA.key]
      }
    }
  },
  {
    id: POLICY_PRESET_IDS.INTERMEDIATE_CA,
    name: "Intermediate CA Certificate",
    description:
      "用于中间证书颁发机构的证书。允许签发终端实体证书和 CRL。",
    useCase: "Intermediate CA, subordinate CA, issuing CA",
    formData: {
      name: "Intermediate CA Certificate",
      description:
        "用于中间证书颁发机构的证书。允许签发终端实体证书和 CRL。",
      basicConstraints: {
        isCA: CertPolicyState.REQUIRED,
        maxPathLength: 0
      },
      keyUsages: {
        requiredUsages: [CertKeyUsageType.KEY_CERT_SIGN, CertKeyUsageType.CRL_SIGN],
        optionalUsages: [
          CertKeyUsageType.KEY_CERT_SIGN,
          CertKeyUsageType.CRL_SIGN,
          CertKeyUsageType.DIGITAL_SIGNATURE
        ]
      },
      extendedKeyUsages: {
        requiredUsages: [],
        optionalUsages: [CertExtendedKeyUsageType.OCSP_SIGNING]
      },
      validity: {
        maxDuration: {
          value: 10,
          unit: CertDurationUnit.YEARS
        }
      },
      attributes: [
        {
          type: CertSubjectAttributeType.COMMON_NAME,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        },
        {
          type: CertSubjectAttributeType.ORGANIZATION,
          include: CertSubjectAttributeInclude.OPTIONAL,
          value: ["*"]
        }
      ],
      subjectAlternativeNames: [],
      signatureAlgorithm: {
        allowedAlgorithms: [
          ...ALGORITHM_FAMILIES.RSA.signature,
          ...ALGORITHM_FAMILIES.ECDSA.signature
        ]
      },
      keyAlgorithm: {
        allowedKeyTypes: [...ALGORITHM_FAMILIES.RSA.key, ...ALGORITHM_FAMILIES.ECDSA.key]
      }
    }
  }
];

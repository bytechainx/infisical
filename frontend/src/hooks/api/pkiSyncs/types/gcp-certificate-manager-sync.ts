import { AppConnection } from "@app/hooks/api/appConnections/enums";

import { PkiSync } from "../enums";
import { RootPkiSyncOptions, TRootPkiSync } from "./common";

export const GCP_CERTIFICATE_MANAGER_GLOBAL_LOCATION = "global";

export const GCP_MAX_CERTIFICATES_PER_MAP_ENTRY = 4;

export enum GcpCertificateManagerScope {
  Default = "default",
  EdgeCache = "edge-cache",
  AllRegions = "all-regions",
  ClientAuth = "client-auth"
}

export const GCP_CERTIFICATE_MANAGER_SCOPES: Record<
  GcpCertificateManagerScope,
  { label: string; description: string }
> = {
  [GcpCertificateManagerScope.Default]: {
    label: "默认",
    description: "全局外部 Application Load Balancer 与区域级服务。"
  },
  [GcpCertificateManagerScope.EdgeCache]: {
    label: "边缘缓存",
    description: "媒体 CDN。"
  },
  [GcpCertificateManagerScope.AllRegions]: {
    label: "所有区域",
    description: "跨区域内部 Application Load Balancer。仅支持全局证书。"
  },
  [GcpCertificateManagerScope.ClientAuth]: {
    label: "客户端身份验证",
    description: "后端 mTLS 客户端证书。"
  }
};

export type TGcpLabel = {
  key: string;
  value: string;
};

export type TGcpCertificateManagerPkiSync = TRootPkiSync & {
  destination: PkiSync.GcpCertificateManager;
  destinationConfig: {
    gcpProjectId: string;
    location: string;
    scope: GcpCertificateManagerScope;
    certificateMapBinding?: {
      certificateMap: string;
      hostname?: string;
    };
  };
  syncOptions: RootPkiSyncOptions & {
    labels?: TGcpLabel[];
  };
  connection: {
    app: AppConnection.GCP;
    name: string;
    id: string;
  };
};

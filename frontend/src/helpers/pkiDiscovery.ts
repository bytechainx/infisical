import { PkiDiscoveryType, WindowsCertificateStore } from "@app/hooks/api/pkiDiscovery/types";

export const PKI_DISCOVERY_TYPE_MAP: Record<
  PkiDiscoveryType,
  { name: string; category: string; description: string; image?: string }
> = {
  [PkiDiscoveryType.Network]: {
    name: "Network",
    category: "Network",
    description: "扫描域名和 IP 范围，以发现 TLS 端口上提供的证书。"
  },
  [PkiDiscoveryType.LinuxServer]: {
    name: "Linux Server",
    category: "Infrastructure",
    description: "通过 SSH 登录并读取 Linux 服务器上的证书文件。",
    image: "SSH.png"
  },
  [PkiDiscoveryType.WindowsServer]: {
    name: "Windows Server",
    category: "Infrastructure",
    description: "通过 WinRM 连接并读取 Windows 证书存储中的证书。",
    image: "Windows.png"
  },
  [PkiDiscoveryType.Kubernetes]: {
    name: "Kubernetes",
    category: "Infrastructure",
    description: "通过网关连接并读取集群 TLS 密钥中的证书。",
    image: "Kubernetes.png"
  }
};

export const DEFAULT_WINDOWS_CERTIFICATE_STORES = [
  WindowsCertificateStore.Personal,
  WindowsCertificateStore.WebHosting
];

export const DEFAULT_LINUX_SEARCH_FOLDERS = [
  "/etc/ssl",
  "/etc/pki",
  "/etc/nginx",
  "/etc/httpd",
  "/etc/letsencrypt",
  "/opt"
];

export const MAX_KUBERNETES_NAMESPACES = 100;

export const DEFAULT_MAX_FOLDER_DEPTH = 8;
export const MAX_FOLDER_DEPTH = 20;
export const DEFAULT_MAX_FILE_SIZE_KB = 512;
export const MAX_FILE_SIZE_KB = 10240;

export const getDiscoveryDocsUrl = (type: PkiDiscoveryType) =>
  `https://infisical.com/docs/documentation/platform/pki/discovery/${type}`;

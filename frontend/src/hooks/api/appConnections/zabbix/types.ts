export type TZabbixHost = {
  host: string;
  hostId: string;
};

export enum ZabbixSyncScope {
  Host = "host",
  Global = "global"
}

export enum ZabbixMacroType {
  Text = 0,
  Secret = 1
}

export const ZABBIX_SYNC_SCOPES = {
  [ZabbixSyncScope.Host]: {
    name: "Host",
    description: "将密钥同步至 Zabbix 中的指定主机。"
  },
  [ZabbixSyncScope.Global]: {
    name: "Global",
    description: "将密钥同步至 Zabbix 的全局作用域。"
  }
};

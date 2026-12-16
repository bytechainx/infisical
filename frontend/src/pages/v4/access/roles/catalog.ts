export type PermissionAction = { value: string; label: string; description?: string };
export type PermissionSubject = {
  subject: string;
  title: string;
  description?: string;
  actions: PermissionAction[];
  conditional?: boolean;
};
export type PolicyTemplate = {
  id: string;
  name: string;
  description?: string;
  icon: string;
  permissions: { subject: string; title: string; actions: PermissionAction[] }[];
};

export const ORG_SUBJECTS: PermissionSubject[] = [
  {
    subject: "member",
    title: "用户管理",
    actions: [
      {
        value: "read",
        label: "查看所有成员"
      },
      {
        value: "create",
        label: "邀请成员"
      },
      {
        value: "edit",
        label: "编辑成员",
        description: "包含启用和停用成员"
      },
      {
        value: "delete",
        label: "移除成员"
      },
      {
        value: "grant-privileges",
        label: "授予权限",
        description: "更改成员拥有的角色"
      }
    ]
  },
  {
    subject: "role",
    title: "角色管理",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "incident-contact",
    title: "事件联系人",
    description: "在安全事件期间接收通知",
    actions: [
      {
        value: "read",
        label: "查看联系人"
      },
      {
        value: "create",
        label: "添加新联系人"
      },
      {
        value: "edit",
        label: "编辑联系人"
      },
      {
        value: "delete",
        label: "移除联系人"
      }
    ]
  },
  {
    subject: "settings",
    title: "组织资料",
    description: "全组织范围设置",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "secret-scanning",
    title: "密钥扫描",
    actions: [
      {
        value: "read",
        label: "查看风险"
      },
      {
        value: "create",
        label: "添加集成"
      },
      {
        value: "edit",
        label: "编辑风险状态"
      },
      {
        value: "delete",
        label: "移除集成"
      }
    ]
  },
  {
    subject: "ldap",
    title: "LDAP",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "scim",
    title: "SCIM",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "github-org-sync",
    title: "GitHub 组织同步",
    description: "将 GitHub 团队同步至 Infisical 用户组",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "kms",
    title: "外部 KMS",
    description: "用于加密的自有密钥管理系统",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "project-templates",
    title: "密钥管理项目模板",
    description: "创建项目时应用",
    actions: [
      {
        value: "read",
        label: "查看并应用"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "sso",
    title: "SSO",
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "bypass-sso-enforcement",
        label: "绕过 SSO 强制要求",
        description: "在强制启用 SSO 时不使用 SSO 登录"
      }
    ]
  },
  {
    subject: "audit-logs",
    title: "审计日志",
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "edit",
        label: "编辑",
        description: "选择要记录的事件"
      }
    ]
  },
  {
    subject: "audit-log-streams",
    title: "审计日志流",
    actions: [
      {
        value: "read",
        label: "读取",
        description: "读取审计日志流及其告警"
      },
      {
        value: "edit",
        label: "编辑",
        description: "创建、更新和删除审计日志流，并管理其告警"
      }
    ]
  },
  {
    subject: "identity",
    title: "机器身份管理",
    actions: [
      {
        value: "read",
        label: "读取身份"
      },
      {
        value: "create",
        label: "创建身份"
      },
      {
        value: "edit",
        label: "编辑身份"
      },
      {
        value: "delete",
        label: "删除身份"
      },
      {
        value: "grant-privileges",
        label: "授予权限",
        description: "分配角色和附加权限"
      },
      {
        value: "revoke-auth",
        label: "吊销认证"
      },
      {
        value: "edit-auth",
        label: "配置身份验证"
      },
      {
        value: "create-token",
        label: "创建令牌"
      },
      {
        value: "get-token",
        label: "获取令牌"
      },
      {
        value: "delete-token",
        label: "删除令牌"
      }
    ]
  },
  {
    subject: "groups",
    title: "用户组管理",
    actions: [
      {
        value: "read",
        label: "读取用户组"
      },
      {
        value: "create",
        label: "创建用户组"
      },
      {
        value: "edit",
        label: "编辑用户组"
      },
      {
        value: "delete",
        label: "删除用户组"
      },
      {
        value: "grant-privileges",
        label: "授予权限",
        description: "分配角色和附加权限"
      },
      {
        value: "add-members",
        label: "添加成员"
      },
      {
        value: "remove-members",
        label: "移除成员"
      }
    ]
  },
  {
    subject: "app-connections",
    title: "应用连接",
    description: "外部平台和服务的凭据",
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "connect",
        label: "连接",
        description: "在同步和集成中使用连接"
      },
      {
        value: "rotate-credentials",
        label: "轮换凭据"
      }
    ]
  },
  {
    subject: "gateway",
    title: "网关",
    description: "将 Infisical 连接到私有基础设施",
    actions: [
      {
        value: "list-gateways",
        label: "列出网关"
      },
      {
        value: "create-gateways",
        label: "创建网关"
      },
      {
        value: "edit-gateways",
        label: "编辑网关"
      },
      {
        value: "delete-gateways",
        label: "删除网关"
      },
      {
        value: "attach-gateways",
        label: "附加网关"
      },
      {
        value: "revoke-gateway-access",
        label: "撤销网关访问权限"
      }
    ]
  },
  {
    subject: "gateway-pool",
    title: "网关池",
    description: "网关组",
    actions: [
      {
        value: "list-gateway-pools",
        label: "列出网关池"
      },
      {
        value: "create-gateway-pools",
        label: "创建网关池"
      },
      {
        value: "edit-gateway-pools",
        label: "编辑网关池"
      },
      {
        value: "delete-gateway-pools",
        label: "删除网关池"
      },
      {
        value: "attach-gateway-pools",
        label: "附加网关池"
      }
    ]
  },
  {
    subject: "relay",
    title: "中继",
    description: "用于传输网关流量的隧道服务器",
    actions: [
      {
        value: "list-relays",
        label: "列出中继"
      },
      {
        value: "create-relays",
        label: "创建中继"
      },
      {
        value: "edit-relays",
        label: "编辑中继"
      },
      {
        value: "delete-relays",
        label: "删除中继"
      },
      {
        value: "revoke-relay-access",
        label: "撤销中继访问权限"
      }
    ]
  },
  {
    subject: "kmip-server",
    title: "KMIP 服务器",
    description: "将 KMIP 请求代理到 Infisical KMS",
    actions: [
      {
        value: "list-kmip-servers",
        label: "列出 KMIP 服务器"
      },
      {
        value: "create-kmip-servers",
        label: "创建 KMIP 服务器"
      },
      {
        value: "edit-kmip-servers",
        label: "编辑 KMIP 服务器"
      },
      {
        value: "delete-kmip-servers",
        label: "删除 KMIP 服务器"
      },
      {
        value: "revoke-kmip-server-access",
        label: "撤销 KMIP 服务器访问权限"
      }
    ]
  },
  {
    subject: "billing",
    title: "账单",
    actions: [
      {
        value: "read",
        label: "查看账单"
      },
      {
        value: "manage-billing",
        label: "管理账单"
      }
    ]
  },
  {
    subject: "email-domains",
    title: "邮箱域名",
    actions: [
      {
        value: "read",
        label: "查看域名"
      },
      {
        value: "create",
        label: "添加域名"
      },
      {
        value: "verify-domain",
        label: "验证域名"
      },
      {
        value: "delete",
        label: "删除域名"
      }
    ]
  },
  {
    subject: "secret-share",
    title: "密钥管理密钥共享",
    description: "对外共享密钥的设置",
    actions: [
      {
        value: "manage-settings",
        label: "管理设置"
      }
    ]
  },
  {
    subject: "secrets-management-insights",
    title: "密钥管理洞察",
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "generate-report",
        label: "生成报告"
      },
      {
        value: "delete-report",
        label: "删除报告"
      },
      {
        value: "search-all-secret-values",
        label: "搜索所有密钥值",
        description: "包含用户不是其成员的项目"
      }
    ]
  },
  {
    subject: "honey-tokens",
    title: "密钥管理蜜罐令牌",
    description: "被使用时触发告警的诱饵凭据",
    actions: [
      {
        value: "setup",
        label: "设置"
      }
    ]
  },
  {
    subject: "project",
    title: "项目",
    description: "创建项目与请求访问权限",
    actions: [
      {
        value: "create",
        label: "创建项目"
      },
      {
        value: "request-access",
        label: "请求访问权限"
      }
    ]
  },
  {
    subject: "organization-admin-console",
    title: "组织管理控制台",
    description: "无需成员身份即可访问所有项目",
    actions: [
      {
        value: "access-all-projects",
        label: "访问所有组织项目",
        description: "绕过项目成员身份"
      }
    ]
  },
  {
    subject: "machine-identity-auth-template",
    title: "机器身份认证模板",
    description: "适用于身份的可复用认证配置",
    actions: [
      {
        value: "list-templates",
        label: "列出模板"
      },
      {
        value: "create-templates",
        label: "创建模板"
      },
      {
        value: "edit-templates",
        label: "编辑模板"
      },
      {
        value: "delete-templates",
        label: "删除模板"
      },
      {
        value: "unlink-templates",
        label: "取消关联模板"
      },
      {
        value: "attach-templates",
        label: "附加模板"
      }
    ]
  },
  {
    subject: "sub-organization",
    title: "子组织",
    description: "组织内的命名空间",
    actions: [
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "编辑"
      },
      {
        value: "delete",
        label: "删除"
      },
      {
        value: "direct-access",
        label: "直接访问",
        description: "无需成为成员"
      },
      {
        value: "link-group",
        label: "关联用户组"
      },
      {
        value: "link-identity",
        label: "关联机器身份"
      }
    ]
  }
];

export const PROJECT_SUBJECTS: PermissionSubject[] = [
  {
    subject: "secrets",
    title: "密钥",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取（旧版）",
        description: "旧版功能，请改用“描述密钥”和“读取值”。"
      },
      {
        value: "describeSecret",
        label: "描述密钥",
        description: "仅包含名称、标签和元数据。不会显示值。"
      },
      {
        value: "readValue",
        label: "读取值"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "create",
        label: "创建"
      }
    ]
  },
  {
    subject: "secret-folders",
    title: "密钥文件夹",
    conditional: true,
    actions: [
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除",
        description: "同时删除文件夹中的所有内容"
      }
    ]
  },
  {
    subject: "secret-imports",
    title: "密钥导入",
    description: "引用来自其他环境或文件夹的密钥",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "dynamic-secrets",
    title: "动态密钥",
    description: "适用于数据库和服务的按需凭据",
    conditional: true,
    actions: [
      {
        value: "read-root-credential",
        label: "读取根凭据"
      },
      {
        value: "create-root-credential",
        label: "创建根凭据"
      },
      {
        value: "edit-root-credential",
        label: "修改根凭据"
      },
      {
        value: "delete-root-credential",
        label: "移除根凭据"
      },
      {
        value: "lease",
        label: "管理租约"
      }
    ]
  },
  {
    subject: "kms",
    title: "项目 KMS 配置",
    description: "用于加密此项目数据的密钥",
    conditional: false,
    actions: [
      {
        value: "edit",
        label: "修改"
      }
    ]
  },
  {
    subject: "integrations",
    title: "原生集成",
    description: "将密钥推送到第三方服务",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "workspace",
    title: "项目",
    conditional: false,
    actions: [
      {
        value: "edit",
        label: "更新项目详情"
      },
      {
        value: "delete",
        label: "删除项目",
        description: "永久删除该项目"
      }
    ]
  },
  {
    subject: "role",
    title: "角色",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "member",
    title: "用户管理",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "添加"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "grant-privileges",
        label: "授予权限（旧版）",
        description: "旧版。请改用“分配角色”和“分配额外权限”。"
      },
      {
        value: "assign-role",
        label: "分配角色"
      },
      {
        value: "assign-additional-privileges",
        label: "分配额外权限"
      },
      {
        value: "assume-privileges",
        label: "临时提权",
        description: "临时使用其他成员的权限执行操作"
      }
    ]
  },
  {
    subject: "identity",
    title: "机器身份管理",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "添加"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "grant-privileges",
        label: "授予权限（旧版）",
        description: "旧版。请改用“分配角色”和“分配额外权限”。"
      },
      {
        value: "assign-role",
        label: "分配角色"
      },
      {
        value: "assign-additional-privileges",
        label: "分配额外权限"
      },
      {
        value: "assume-privileges",
        label: "临时提权",
        description: "临时使用机器身份的权限执行操作"
      },
      {
        value: "revoke-auth",
        label: "吊销认证"
      },
      {
        value: "edit-auth",
        label: "配置身份验证方式"
      },
      {
        value: "create-token",
        label: "创建令牌"
      },
      {
        value: "get-token",
        label: "获取令牌"
      },
      {
        value: "delete-token",
        label: "删除令牌"
      }
    ]
  },
  {
    subject: "groups",
    title: "用户组管理",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "grant-privileges",
        label: "授予权限（旧版）",
        description: "旧版功能，请改用“分配角色”。"
      },
      {
        value: "assign-role",
        label: "分配角色"
      }
    ]
  },
  {
    subject: "webhooks",
    title: "Webhooks",
    description: "密钥事件通知",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "service-tokens",
    title: "服务令牌",
    description: "用于编程访问的令牌",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "honey-tokens",
    title: "蜜罐令牌",
    description: "被使用时触发告警的诱饵凭据",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "read-credentials",
        label: "读取凭据"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "reset",
        label: "重置"
      },
      {
        value: "revoke",
        label: "撤销"
      }
    ]
  },
  {
    subject: "proxied-services",
    title: "代理服务",
    description: "Agent 流量路由经过的服务",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "proxy",
        label: "代理",
        description: "用于路由流量的代理身份"
      },
      {
        value: "report-usage",
        label: "报告用量",
        description: "用于记录最近使用的代理"
      }
    ]
  },
  {
    subject: "settings",
    title: "设置",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "edit",
        label: "修改"
      }
    ]
  },
  {
    subject: "secret-validation-rules",
    title: "密钥验证规则",
    description: "密钥必须满足的约束",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "environments",
    title: "环境管理",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "commits",
    title: "提交记录",
    description: "密钥版本历史记录与回滚",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "查看"
      },
      {
        value: "perform-rollback",
        label: "执行回滚"
      }
    ]
  },
  {
    subject: "tags",
    title: "标签",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "audit-logs",
    title: "审计日志",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "edit",
        label: "编辑",
        description: "选择要记录的事件以及日志的保留时长"
      }
    ]
  },
  {
    subject: "insights",
    title: "洞察",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "generate-report",
        label: "生成报告"
      },
      {
        value: "delete-report",
        label: "删除报告"
      }
    ]
  },
  {
    subject: "ip-allowlist",
    title: "IP 允许列表",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "secret-approval",
    title: "审批策略",
    description: "密钥更改和访问请求的审批",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      }
    ]
  },
  {
    subject: "secret-rotation",
    title: "密钥轮换",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取配置"
      },
      {
        value: "read-generated-credentials",
        label: "读取生成的凭据"
      },
      {
        value: "create",
        label: "创建配置"
      },
      {
        value: "edit",
        label: "修改配置"
      },
      {
        value: "delete",
        label: "移除配置"
      },
      {
        value: "rotate-secrets",
        label: "轮换密钥"
      }
    ]
  },
  {
    subject: "secret-syncs",
    title: "密钥同步",
    description: "将密钥推送到外部目标",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取"
      },
      {
        value: "create",
        label: "创建"
      },
      {
        value: "edit",
        label: "修改"
      },
      {
        value: "delete",
        label: "移除"
      },
      {
        value: "sync-secrets",
        label: "触发同步"
      },
      {
        value: "import-secrets",
        label: "从目标位置导入密钥"
      },
      {
        value: "remove-secrets",
        label: "从目标位置移除密钥"
      }
    ]
  },
  {
    subject: "secret-event-subscriptions",
    title: "密钥事件订阅",
    description: "接收密钥生命周期事件",
    conditional: true,
    actions: [
      {
        value: "subscribe-to-creation-events",
        label: "订阅创建事件"
      },
      {
        value: "subscribe-to-deletion-events",
        label: "订阅删除事件"
      },
      {
        value: "subscribe-to-update-events",
        label: "订阅更新事件"
      },
      {
        value: "subscribe-to-import-mutation-events",
        label: "订阅导入变更事件"
      }
    ]
  },
  {
    subject: "app-connections",
    title: "应用连接",
    description: "外部平台和服务的凭据",
    conditional: true,
    actions: [
      {
        value: "read-app-connections",
        label: "读取"
      },
      {
        value: "create-app-connections",
        label: "创建"
      },
      {
        value: "edit-app-connections",
        label: "更新"
      },
      {
        value: "delete-app-connections",
        label: "删除"
      },
      {
        value: "connect-app-connections",
        label: "连接",
        description: "在同步和集成中使用连接"
      },
      {
        value: "rotate-credentials",
        label: "轮换凭据"
      }
    ]
  },
  {
    subject: "project-folder-grant",
    title: "项目文件夹授权",
    description: "访问特定环境和路径中的密钥",
    conditional: true,
    actions: [
      {
        value: "read-grant",
        label: "读取"
      },
      {
        value: "create-grant",
        label: "创建授权"
      },
      {
        value: "revoke-grant",
        label: "撤销授权"
      }
    ]
  },
  {
    subject: "secret-approval-request",
    title: "密钥审批请求",
    description: "待审批的密钥更改",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取"
      }
    ]
  }
];

export const POLICY_TEMPLATES: PolicyTemplate[] = [
  {
    id: "secret-viewer",
    name: "Secret viewing policies",
    icon: "Eye",
    permissions: [
      {
        subject: "secret-rollback",
        title: "密钥回滚",
        actions: [
          {
            value: "read",
            label: "查看"
          }
        ]
      },
      {
        subject: "secret-imports",
        title: "密钥导入",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "secrets",
        title: "密钥",
        actions: [
          {
            value: "describeSecret",
            label: "描述密钥",
            description: "仅包含名称、标签和元数据。不会显示值。"
          },
          {
            value: "readValue",
            label: "读取值"
          }
        ]
      },
      {
        subject: "dynamic-secrets",
        title: "动态密钥",
        actions: [
          {
            value: "read-root-credential",
            label: "读取根凭据"
          }
        ]
      },
      {
        subject: "environments",
        title: "环境管理",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "tags",
        title: "标签",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "secret-rotation",
        title: "密钥轮换",
        actions: [
          {
            value: "read",
            label: "读取配置"
          }
        ]
      },
      {
        subject: "integrations",
        title: "原生集成",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "secret-syncs",
        title: "密钥同步",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "commits",
        title: "提交记录",
        actions: [
          {
            value: "read",
            label: "查看"
          }
        ]
      },
      {
        subject: "honey-tokens",
        title: "蜜罐令牌",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "proxied-services",
        title: "代理服务",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      }
    ]
  },
  {
    id: "secret-editor",
    name: "Secret editing policies",
    icon: "Pencil",
    permissions: [
      {
        subject: "environments",
        title: "环境管理",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "dynamic-secrets",
        title: "动态密钥",
        actions: [
          {
            value: "read-root-credential",
            label: "读取根凭据"
          },
          {
            value: "create-root-credential",
            label: "创建根凭据"
          },
          {
            value: "edit-root-credential",
            label: "修改根凭据"
          },
          {
            value: "delete-root-credential",
            label: "移除根凭据"
          },
          {
            value: "lease",
            label: "管理租约"
          }
        ]
      },
      {
        subject: "secrets",
        title: "密钥",
        actions: [
          {
            value: "describeSecret",
            label: "描述密钥",
            description: "仅包含名称、标签和元数据。不会显示值。"
          },
          {
            value: "readValue",
            label: "读取值"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "secret-rollback",
        title: "密钥回滚",
        actions: [
          {
            value: "read",
            label: "查看"
          },
          {
            value: "create",
            label: "执行回滚"
          }
        ]
      },
      {
        subject: "tags",
        title: "标签",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "secret-imports",
        title: "密钥导入",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "secret-rotation",
        title: "密钥轮换",
        actions: [
          {
            value: "read",
            label: "读取配置"
          },
          {
            value: "read-generated-credentials",
            label: "读取生成的凭据"
          },
          {
            value: "create",
            label: "创建配置"
          },
          {
            value: "edit",
            label: "修改配置"
          },
          {
            value: "delete",
            label: "移除配置"
          },
          {
            value: "rotate-secrets",
            label: "轮换密钥"
          }
        ]
      },
      {
        subject: "secret-folders",
        title: "密钥文件夹",
        actions: [
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除",
            description: "同时删除文件夹中的所有内容"
          }
        ]
      },
      {
        subject: "integrations",
        title: "原生集成",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "secret-syncs",
        title: "密钥同步",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "sync-secrets",
            label: "触发同步"
          },
          {
            value: "import-secrets",
            label: "从目标位置导入密钥"
          },
          {
            value: "remove-secrets",
            label: "从目标位置移除密钥"
          }
        ]
      },
      {
        subject: "commits",
        title: "提交记录",
        actions: [
          {
            value: "read",
            label: "查看"
          },
          {
            value: "perform-rollback",
            label: "执行回滚"
          }
        ]
      },
      {
        subject: "honey-tokens",
        title: "蜜罐令牌",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "read-credentials",
            label: "读取凭据"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "reset",
            label: "重置"
          },
          {
            value: "revoke",
            label: "撤销"
          }
        ]
      },
      {
        subject: "proxied-services",
        title: "代理服务",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "proxy",
            label: "代理",
            description: "用于路由流量的代理身份"
          },
          {
            value: "report-usage",
            label: "报告用量",
            description: "用于记录最近使用的代理"
          }
        ]
      }
    ]
  },
  {
    id: "project-manager",
    name: "Project management policies",
    icon: "Users",
    permissions: [
      {
        subject: "audit-logs",
        title: "审计日志",
        actions: [
          {
            value: "read",
            label: "读取"
          }
        ]
      },
      {
        subject: "groups",
        title: "用户组管理",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "assign-role",
            label: "分配角色"
          }
        ]
      },
      {
        subject: "member",
        title: "用户管理",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "添加"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "assign-role",
            label: "分配角色"
          },
          {
            value: "assign-additional-privileges",
            label: "分配额外权限"
          },
          {
            value: "assume-privileges",
            label: "临时提权",
            description: "临时使用其他成员的权限执行操作"
          }
        ]
      },
      {
        subject: "identity",
        title: "机器身份管理",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "添加"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "assign-role",
            label: "分配角色"
          },
          {
            value: "assign-additional-privileges",
            label: "分配额外权限"
          },
          {
            value: "assume-privileges",
            label: "临时提权",
            description: "临时使用机器身份的权限执行操作"
          },
          {
            value: "revoke-auth",
            label: "吊销认证"
          },
          {
            value: "edit-auth",
            label: "配置身份验证方式"
          },
          {
            value: "create-token",
            label: "创建令牌"
          },
          {
            value: "get-token",
            label: "获取令牌"
          },
          {
            value: "delete-token",
            label: "删除令牌"
          }
        ]
      },
      {
        subject: "workspace",
        title: "项目",
        actions: [
          {
            value: "edit",
            label: "更新项目详情"
          },
          {
            value: "delete",
            label: "删除项目",
            description: "永久删除该项目"
          }
        ]
      },
      {
        subject: "role",
        title: "角色",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "settings",
        title: "设置",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "edit",
            label: "修改"
          }
        ]
      },
      {
        subject: "ip-allowlist",
        title: "IP 允许列表",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "kms",
        title: "项目 KMS 配置",
        actions: [
          {
            value: "edit",
            label: "修改"
          }
        ]
      },
      {
        subject: "secret-approval",
        title: "审批策略",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "service-tokens",
        title: "服务令牌",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      },
      {
        subject: "honey-tokens",
        title: "蜜罐令牌",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "read-credentials",
            label: "读取凭据"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "reset",
            label: "重置"
          },
          {
            value: "revoke",
            label: "撤销"
          }
        ]
      },
      {
        subject: "proxied-services",
        title: "代理服务",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          },
          {
            value: "proxy",
            label: "代理",
            description: "用于路由流量的代理身份"
          },
          {
            value: "report-usage",
            label: "报告用量",
            description: "用于记录最近使用的代理"
          }
        ]
      },
      {
        subject: "webhooks",
        title: "Webhooks",
        actions: [
          {
            value: "read",
            label: "读取"
          },
          {
            value: "create",
            label: "创建"
          },
          {
            value: "edit",
            label: "修改"
          },
          {
            value: "delete",
            label: "移除"
          }
        ]
      }
    ]
  },
  {
    id: "agent-proxy",
    name: "Agent proxy policies",
    description: "适用于 Agent 代理：读取密钥值、租用动态密钥并报告使用情况",
    icon: "Share2",
    permissions: [
      {
        subject: "secrets",
        title: "密钥",
        actions: [
          {
            value: "describeSecret",
            label: "描述密钥",
            description: "仅包含名称、标签和元数据。不会显示值。"
          },
          {
            value: "readValue",
            label: "读取值"
          }
        ]
      },
      {
        subject: "dynamic-secrets",
        title: "动态密钥",
        actions: [
          {
            value: "lease",
            label: "管理租约"
          }
        ]
      },
      {
        subject: "proxied-services",
        title: "代理服务",
        actions: [
          {
            value: "report-usage",
            label: "报告用量",
            description: "用于记录最近使用的代理"
          }
        ]
      }
    ]
  },
  {
    id: "agent",
    name: "Agent policies",
    description: "适用于 Agent 身份：通过代理服务路由流量",
    icon: "Bot",
    permissions: [
      {
        subject: "proxied-services",
        title: "代理服务",
        actions: [
          {
            value: "proxy",
            label: "代理",
            description: "用于路由流量的代理身份"
          }
        ]
      }
    ]
  }
];

export const ACTION_ALLOWED_CONDITIONS: Record<string, Record<string, string[]>> = {
  member: {
    read: [],
    create: [],
    edit: [],
    delete: [],
    "assume-privileges": ["userEmail"],
    "grant-privileges": ["userEmail", "assignableRole", "assignableSubject", "assignableAction"],
    "assign-role": ["userEmail", "assignableRole"],
    "assign-additional-privileges": ["userEmail", "assignableSubject", "assignableAction"]
  },
  identity: {
    read: ["identityId"],
    create: [],
    edit: ["identityId"],
    delete: ["identityId"],
    "grant-privileges": ["identityId", "assignableRole", "assignableSubject", "assignableAction"],
    "assign-role": ["identityId", "assignableRole"],
    "assign-additional-privileges": ["identityId", "assignableSubject", "assignableAction"],
    "assume-privileges": ["identityId"],
    "revoke-auth": ["identityId"],
    "edit-auth": ["identityId"],
    "create-token": ["identityId"],
    "get-token": ["identityId"],
    "delete-token": ["identityId"]
  },
  groups: {
    read: [],
    create: [],
    edit: [],
    delete: [],
    "grant-privileges": ["groupName", "assignableRole"],
    "assign-role": ["groupName", "assignableRole"]
  }
};

export const KMS_KEY_SUBJECTS: PermissionSubject[] = [
  {
    subject: "cmek",
    title: "KMS 密钥",
    description: "管理加密密钥和加密操作",
    actions: [
      { value: "read", label: "读取", description: "查看 KMS 密钥及其元数据" },
      { value: "create", label: "创建", description: "创建新的 KMS 加密密钥" },
      { value: "edit", label: "修改", description: "更新 KMS 密钥配置" },
      { value: "delete", label: "移除", description: "删除 KMS 密钥" },
      { value: "encrypt", label: "加密", description: "使用 KMS 密钥加密数据" },
      { value: "decrypt", label: "解密", description: "使用 KMS 密钥解密数据" },
      { value: "sign", label: "签名", description: "使用 KMS 密钥创建签名" },
      { value: "verify", label: "验证", description: "使用 KMS 密钥验证签名" },
      { value: "generate-mac", label: "生成 MAC", description: "使用 KMS 密钥生成 MAC" },
      { value: "verify-mac", label: "验证 MAC", description: "使用 KMS 密钥验证 MAC" },
      { value: "rotate", label: "轮换", description: "轮换 KMS 密钥材料" },
      {
        value: "export-private-key",
        label: "导出私钥",
        description: "从 KMS 导出私钥（敏感操作）"
      },
      {
        value: "publish-public-key",
        label: "发布公钥",
        description: "在无需认证的 JWKS URL 上发布签名验证密钥的公钥"
      }
    ]
  },
  {
    subject: "kmip",
    title: "KMIP",
    description: "通过 KMIP 协议管理密钥",
    actions: [
      {
        value: "read-clients",
        label: "读取客户端",
        description: "查看 KMIP 客户端及其配置"
      },
      {
        value: "create-clients",
        label: "创建客户端",
        description: "注册新 KMIP 客户端"
      },
      {
        value: "update-clients",
        label: "修改客户端",
        description: "更新 KMIP 客户端设置"
      },
      { value: "delete-clients", label: "删除客户端", description: "移除 KMIP 客户端" },
      {
        value: "generate-client-certificates",
        label: "生成客户端证书",
        description: "为 KMIP 客户端生成身份验证证书"
      }
    ]
  }
];

export const CERT_MANAGER_SUBJECTS: PermissionSubject[] = [
  {
    subject: "certificate-authorities",
    title: "证书颁发机构",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看证书颁发机构及其配置"
      },
      { value: "create", label: "创建", description: "创建新的证书颁发机构" },
      { value: "edit", label: "修改", description: "更新证书颁发机构设置" },
      { value: "delete", label: "移除", description: "删除证书颁发机构" },
      {
        value: "issue-ca-certificate",
        label: "签发 CA 证书",
        description: "从证书颁发机构签发证书"
      },
      {
        value: "sign-intermediate",
        label: "签发中间 CA",
        description: "签发中间 CA 证书"
      }
    ]
  },
  {
    subject: "certificates",
    title: "证书",
    conditional: true,
    actions: [
      { value: "read", label: "读取", description: "查看证书及其元数据" },
      {
        value: "read-private-key",
        label: "读取私钥",
        description: "访问并查看证书私钥（敏感操作）"
      },
      {
        value: "import",
        label: "导入",
        description: "将现有证书导入系统"
      },
      { value: "edit", label: "修改", description: "更新证书属性" },
      { value: "delete", label: "移除", description: "删除证书" }
    ]
  },
  {
    subject: "certificate-profiles",
    title: "证书配置文件",
    conditional: true,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看证书配置文件及其配置"
      },
      { value: "create", label: "创建", description: "创建新的证书配置文件" },
      { value: "edit", label: "修改", description: "更新证书配置文件设置" },
      { value: "delete", label: "移除", description: "删除证书配置文件" },
      {
        value: "issue-cert",
        label: "请求证书",
        description: "使用配置文件请求新证书"
      }
    ]
  },
  {
    subject: "certificate-policies",
    title: "证书策略",
    conditional: true,
    actions: [
      { value: "read", label: "读取", description: "查看证书策略及其规则" },
      { value: "create", label: "创建", description: "创建新的证书策略" },
      { value: "edit", label: "修改", description: "更新证书策略规则" },
      { value: "delete", label: "移除", description: "删除证书策略" }
    ]
  },
  {
    subject: "certificate-application",
    title: "应用",
    description: "自行签发证书的服务和工作负载",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description:
          "查看证书管理中的所有应用。除非您是该应用的成员，否则其详细信息将保持隐藏"
      },
      {
        value: "list",
        label: "列表",
        description: "列出证书管理中的应用"
      },
      { value: "create", label: "创建", description: "创建新应用" }
    ]
  },
  {
    subject: "pki-subscribers",
    title: "PKI 订阅者",
    description: "接收证书的实体",
    conditional: true,
    actions: [
      { value: "read", label: "读取", description: "查看 PKI 订阅者及其详情" },
      { value: "create", label: "创建", description: "注册新 PKI 订阅者" },
      { value: "edit", label: "修改", description: "更新订阅者配置" },
      { value: "delete", label: "移除", description: "移除 PKI 订阅者" },
      {
        value: "list-certs",
        label: "列出证书",
        description: "查看与订阅者关联的证书"
      }
    ]
  },
  {
    subject: "pki-collections",
    title: "PKI 集合",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看 PKI 集合" },
      { value: "create", label: "创建", description: "创建新的证书集合" },
      { value: "edit", label: "修改", description: "更新集合属性" },
      { value: "delete", label: "移除", description: "删除 PKI 集合" }
    ]
  },
  {
    subject: "pki-alerts",
    title: "PKI 告警",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看 PKI 告警与通知" },
      { value: "create", label: "创建", description: "配置新的证书过期告警" },
      { value: "edit", label: "修改", description: "更新告警配置" },
      { value: "delete", label: "移除", description: "删除 PKI 告警" }
    ]
  },
  {
    subject: "certificate-inventory-views",
    title: "清单视图",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看已保存的清单视图" },
      { value: "create", label: "创建", description: "创建新的资产清单视图" },
      { value: "edit", label: "修改", description: "更新清单视图并切换共享状态" },
      { value: "delete", label: "移除", description: "删除资产清单视图" }
    ]
  },
  {
    subject: "pki-syncs",
    title: "证书同步",
    conditional: true,
    actions: [
      { value: "read", label: "读取", description: "查看证书同步配置" },
      { value: "create", label: "创建", description: "配置新的证书同步" },
      { value: "edit", label: "修改", description: "更新同步配置" },
      { value: "delete", label: "移除", description: "删除证书同步配置" },
      {
        value: "sync-certificates",
        label: "触发同步",
        description: "手动触发证书同步"
      },
      {
        value: "import-certificates",
        label: "从目标位置导入证书",
        description: "从同步目标导入证书"
      },
      {
        value: "remove-certificates",
        label: "从目标位置移除证书",
        description: "从目标位置移除已同步的证书"
      },
      {
        value: "set-health-check-command",
        label: "设置健康检查",
        description: "设置同步在分发前于目标主机上运行的命令"
      },
      {
        value: "set-post-sync-command",
        label: "设置同步后命令",
        description: "设置同步在分发后于目标主机上运行的命令"
      },
      {
        value: "set-target-host",
        label: "设置目标主机",
        description:
          "选择使用 LDAP 连接时同步要下发到的主机。同步将使用该连接的凭据向该主机进行身份验证"
      }
    ]
  },
  {
    subject: "pki-discovery",
    title: "PKI 发现",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看 PKI 发现配置与结果"
      },
      { value: "create", label: "创建", description: "配置新的 PKI 发现扫描" },
      { value: "edit", label: "修改", description: "更新发现配置" },
      { value: "delete", label: "移除", description: "删除 PKI 发现配置" },
      { value: "run-scan", label: "运行扫描", description: "触发证书发现扫描" }
    ]
  },
  {
    subject: "pki-certificate-installations",
    title: "证书安装",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看证书安装记录" },
      { value: "edit", label: "修改", description: "更新安装属性" },
      { value: "delete", label: "移除", description: "移除证书安装记录" }
    ]
  },
  {
    subject: "code-signers",
    title: "PKI 代码签名",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看代码签名者与签名操作" },
      { value: "create", label: "创建", description: "创建新的代码签名者" },
      { value: "edit", label: "修改", description: "更新代码签名者配置" },
      { value: "delete", label: "移除", description: "删除代码签名者" },
      { value: "sign", label: "签名", description: "执行代码签名操作" }
    ]
  },
  {
    subject: "hsm-connectors",
    title: "HSM 连接器",
    description: "将 Infisical 桥接至您的 HSM",
    conditional: false,
    actions: [
      {
        value: "read-hsm-connectors",
        label: "读取",
        description: "查看 HSM 连接器及其配置（绝不返回 PIN）"
      },
      {
        value: "create-hsm-connectors",
        label: "创建",
        description: "创建新的 HSM 连接器"
      },
      {
        value: "edit-hsm-connectors",
        label: "更新",
        description: "编辑名称、描述、密钥名称前缀、路由或轮换 PIN"
      },
      {
        value: "delete-hsm-connectors",
        label: "删除",
        description: "删除 HSM 连接器（若有证书引用则将被阻止）"
      },
      {
        value: "test-hsm-connectors",
        label: "验证",
        description: "验证连接器能否通过网关连接到 HSM"
      },
      {
        value: "attach-hsm-connectors",
        label: "附加",
        description:
          "签发证书时附加 HSM 连接器（将在 HSM 上生成新的密钥对）"
      }
    ]
  }
];

export const SECRET_SCANNING_SUBJECTS: PermissionSubject[] = [
  {
    subject: "secret-scanning-data-sources",
    title: "密钥扫描数据源",
    conditional: false,
    actions: [
      {
        value: "read-data-sources",
        label: "读取数据源",
        description: "查看已配置的密钥扫描数据源"
      },
      {
        value: "create-data-sources",
        label: "创建数据源",
        description: "添加新数据源"
      },
      {
        value: "edit-data-sources",
        label: "修改数据源",
        description: "更新数据源配置"
      },
      {
        value: "delete-data-sources",
        label: "删除数据源",
        description: "移除数据源"
      },
      {
        value: "read-data-source-resources",
        label: "读取资源",
        description: "查看数据源中已发现的资源"
      },
      {
        value: "read-data-source-scans",
        label: "读取扫描",
        description: "查看扫描历史与结果"
      },
      {
        value: "trigger-data-source-scans",
        label: "触发扫描",
        description: "手动发起密钥扫描"
      }
    ]
  },
  {
    subject: "secret-scanning-findings",
    title: "密钥扫描发现",
    conditional: false,
    actions: [
      {
        value: "read-findings",
        label: "读取发现项",
        description: "查看检测到的密钥与漏洞"
      },
      {
        value: "update-findings",
        label: "更新发现结果",
        description: "将发现结果标记为已解决或误报"
      }
    ]
  },
  {
    subject: "secret-scanning-configs",
    title: "密钥扫描配置",
    conditional: false,
    actions: [
      {
        value: "read-configs",
        label: "读取配置",
        description: "查看密钥扫描配置"
      },
      {
        value: "update-configs",
        label: "更新配置",
        description: "修改扫描规则与设置"
      }
    ]
  }
];

export const AGENT_VAULT_SUBJECTS: PermissionSubject[] = [
  {
    subject: "agent-vault-access-bundles",
    title: "访问包",
    description: "智能体可访问的范围及谁可以访问它",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看访问包及其连接" },
      {
        value: "create",
        label: "创建",
        description: "创建访问包并添加连接"
      },
      {
        value: "edit",
        label: "修改",
        description: "更新访问包及其凭据"
      },
      { value: "delete", label: "移除", description: "删除访问包" },
      {
        value: "manage-members",
        label: "管理成员",
        description: "授予和撤销对捆绑包的访问权限"
      }
    ]
  },
  {
    subject: "agent-vault-sessions",
    title: "会话",
    description: "Agent 运行时使用的令牌",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看您自己的会话" },
      {
        value: "create",
        label: "创建",
        description: "为您可访问的访问包签发会话"
      },
      { value: "edit", label: "编辑", description: "更改您自己会话的标签" },
      { value: "revoke", label: "撤销", description: "撤销您自己的会话" },
      {
        value: "read-any",
        label: "读取任意",
        description: "查看所有人的会话及其会话日志"
      },
      { value: "edit-any", label: "编辑任意", description: "更改任何人的会话标签" },
      { value: "revoke-any", label: "撤销任意", description: "撤销任意用户的会话" },
      {
        value: "create-with-inline-services",
        label: "使用内联服务创建",
        description: "随会话发送服务，而非仅指定访问包名称"
      },
      {
        value: "create-with-inline-skills",
        label: "使用内联技能创建",
        description: "随会话发送技能，而非仅指定访问包名称"
      }
    ]
  },
  {
    subject: "agent-vault-proxies",
    title: "代理",
    description: "用于附加凭据的出口代理",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看代理、其健康状况及证书颁发机构指纹"
      },
      {
        value: "create",
        label: "创建",
        description: "注册代理并签发其注册令牌"
      },
      { value: "edit", label: "修改", description: "更新代理设置" },
      { value: "delete", label: "移除", description: "删除代理" },
      {
        value: "issue-token",
        label: "签发令牌",
        description: "为代理签发替换注册令牌"
      },
      { value: "revoke", label: "撤销", description: "撤销代理的访问令牌" }
    ]
  },
  {
    subject: "agent-vault-skills",
    title: "技能",
    description: "访问包向 Agent 提供的技能",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看技能、其版本与文件" },
      { value: "create", label: "创建", description: "添加技能" },
      { value: "edit", label: "修改", description: "发布和恢复技能版本" },
      { value: "delete", label: "移除", description: "删除技能" }
    ]
  },
  {
    subject: "agent-vault-hooks",
    title: "钩子",
    description: "代理在附加凭据前会询问的服务器",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看 Hook 及使用它们的服务" },
      { value: "create", label: "创建", description: "添加钩子" },
      { value: "edit", label: "修改", description: "更改 Hook 的 URL 或密钥" },
      { value: "delete", label: "移除", description: "删除钩子" }
    ]
  },
  {
    subject: "agent-vault-variables",
    title: "变量",
    description: "服务可使用的全局变量",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看全局变量及使用它们的服务"
      },
      { value: "create", label: "创建", description: "添加全局变量" },
      { value: "edit", label: "修改", description: "更改全局变量的键或值" },
      { value: "delete", label: "移除", description: "删除全局变量" },
      { value: "read-value", label: "读取值", description: "显示全局变量的值" }
    ]
  }
];

export const IAC_SUBJECTS: PermissionSubject[] = [
  {
    subject: "iac-runs",
    title: "运行",
    description: "规划并应用基础设施变更",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看运行记录、执行计划与日志"
      },
      {
        value: "plan",
        label: "方案",
        description: "启动运行和推测计划"
      },
      {
        value: "apply",
        label: "应用",
        description: "确认应用计划或丢弃计划"
      },
      {
        value: "cancel",
        label: "取消",
        description: "取消正在进行的运行"
      }
    ]
  },
  {
    subject: "iac-variables",
    title: "变量",
    description: "管理传递给运行任务的变量",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看变量（绝不返回敏感值）"
      },
      {
        value: "create",
        label: "创建",
        description: "添加 Terraform 变量"
      },
      {
        value: "edit",
        label: "修改",
        description: "更改 Terraform 变量的键、值或设置"
      },
      {
        value: "delete",
        label: "移除",
        description: "删除 Terraform 变量"
      },
      {
        value: "manage-environment",
        label: "管理环境变量",
        description:
          "添加、修改和删除环境变量。由于这些变量会影响运行的执行内容，此权限还允许成员读取敏感变量和原始状态。"
      }
    ]
  },
  {
    subject: "iac-state",
    title: "状态",
    description: "查看并保护项目状态",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看资源、输出及状态版本"
      },
      {
        value: "read-raw",
        label: "读取原始状态",
        description: "下载原始状态文件，其中可能包含密钥"
      },
      {
        value: "lock",
        label: "锁定",
        description: "锁定项目并释放您自己的锁"
      },
      {
        value: "force-unlock",
        label: "强制解锁",
        description: "释放由某次运行或其他成员持有的锁，从而终止该次运行"
      },
      {
        value: "import",
        label: "导入状态",
        description: "使用上传的状态文件替换当前状态"
      }
    ]
  },
  {
    subject: "iac-settings",
    title: "基础设施设置",
    description: "管理引擎、执行器和仓库",
    conditional: false,
    actions: [
      {
        value: "read",
        label: "读取",
        description: "查看引擎、执行器与仓库设置"
      },
      {
        value: "edit",
        label: "修改",
        description: "更改引擎、执行器、自动应用和仓库设置"
      }
    ]
  }
];

export const APPROVAL_SUBJECTS: PermissionSubject[] = [
  {
    subject: "approval-requests",
    title: "访问请求",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看所有待处理的访问请求" },
      { value: "create", label: "创建", description: "提交新的访问请求" }
    ]
  },
  {
    subject: "approval-request-grants",
    title: "访问授权",
    description: "由已批准请求授予的访问权限",
    conditional: false,
    actions: [
      { value: "read", label: "读取", description: "查看当前及历史访问授权" },
      { value: "revoke", label: "撤销", description: "撤销活动访问授权" }
    ]
  }
];

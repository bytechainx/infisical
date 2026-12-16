import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { buildStatementFields, StatementAccordion } from "../shared";
import { defineDynamicSecretProvider } from "../types";
import {
  getSapAseCreateDefaultValues,
  getSapAseCreatePayload,
  getSapAseEditDefaultValues,
  getSapAseEditPayload,
  SAP_ASE_CUSTOM_RENDERER_REASONS,
  sapAseCreateFormSchema,
  sapAseEditFormSchema
} from "./sapAseContract";

const sapAseCreateConnectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "ase.example.com",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", layout: "half" },
  { name: "inputs.database", type: "text", label: "数据库", placeholder: "app_db" },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "sa",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "密码",
    placeholder: "输入数据库密码",
    autoComplete: "new-password",
    layout: "half"
  }
] as const;

const sapAseAdvancedFields = buildStatementFields({
  includeRenew: false,
  copy: {
    creation:
      "Username and password are dynamically provisioned. The sp_addlogin statement runs against the master database; other statements run against the selected database.",
    revocation:
      "Username is dynamically provisioned. The sp_droplogin statement runs against the master database; other statements run against the selected database."
  }
});

const SapAseCreateFields = () => (
  <>
    <DynamicSecretProviderGroup id="sap-ase-connection" presentation="panel">
      <DynamicSecretProviderFields fields={sapAseCreateConnectionFields} />
    </DynamicSecretProviderGroup>
    <StatementAccordion title="修改 SQL 语句" fields={sapAseAdvancedFields} />
  </>
);

const SapAseEditFields = () => (
  <>
    <DynamicSecretProviderGroup id="sap-ase-connection" presentation="panel">
      <DynamicSecretProviderFields fields={sapAseCreateConnectionFields} />
    </DynamicSecretProviderGroup>
    <StatementAccordion title="修改 SQL 语句" fields={sapAseAdvancedFields} />
  </>
);

export const sapAseDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.SapAse,
  label: "SAP ASE",
  create: {
    schema: sapAseCreateFormSchema,
    getDefaultValues: getSapAseCreateDefaultValues,
    toPayload: getSapAseCreatePayload,
    customRenderer: {
      reasons: SAP_ASE_CUSTOM_RENDERER_REASONS,
      Component: SapAseCreateFields
    },
    submitLabel: "Submit"
  },
  edit: {
    schema: sapAseEditFormSchema,
    getDefaultValues: getSapAseEditDefaultValues,
    toPayload: getSapAseEditPayload,
    customRenderer: {
      reasons: SAP_ASE_CUSTOM_RENDERER_REASONS,
      Component: SapAseEditFields
    },
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

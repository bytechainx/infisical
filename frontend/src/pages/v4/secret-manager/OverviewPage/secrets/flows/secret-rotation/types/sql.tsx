import { useWatch } from "react-hook-form";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";

import {
  CreateUserStatementAlert,
  PasswordRequirementsFields,
  ReviewSection,
  type RotationViews,
  SecretsMappingFields,
  TextField,
  useRotationForm
} from "../fields";
import { ROTATION_TEMPLATES } from "../model";
import { DEFAULT_PASSWORD_REQUIREMENTS, SecretRotation } from "../schemas";

type SqlRotation =
  | SecretRotation.PostgresCredentials
  | SecretRotation.MsSqlCredentials
  | SecretRotation.MySqlCredentials
  | SecretRotation.OracleDBCredentials;

const useType = () => {
  const { control } = useRotationForm();
  return useWatch({ control, name: "type" }) as SecretRotation;
};

function SqlParameters() {
  const type = useType() as SqlRotation;
  const template = ROTATION_TEMPLATES[type];
  const isOracle = type === SecretRotation.OracleDBCredentials;
  return (
    <Tabs defaultValue="statement">
      <TabsList>
        <TabsTrigger value="statement">常规</TabsTrigger>
        <TabsTrigger value="advance">高级</TabsTrigger>
      </TabsList>
      <TabsContent value="statement">
        <Stack gap={16}>
          <Grid columns={2} gap={8}>
            <TextField
              name="parameters.username1"
              label="数据库用户名 1"
              placeholder={isOracle ? "INFISICAL_USER_1" : "infisical_user_1"}
            />
            <TextField
              name="parameters.username2"
              label="数据库用户名 2"
              placeholder={isOracle ? "INFISICAL_USER_2" : "infisical_user_2"}
            />
          </Grid>
          <CreateUserStatementAlert statement={template.createUserStatement ?? ""} />
        </Stack>
      </TabsContent>
      <TabsContent value="advance">
        <Stack gap={16}>
          <TextField
            name="parameters.rotationStatement"
            label="轮换语句"
            description="用户名、密码和数据库均动态预配。"
            defaultValue={template.rotationStatement}
            multiline
            rows={3}
          />
          <PasswordRequirementsFields
            defaultRequirements={{
              ...DEFAULT_PASSWORD_REQUIREMENTS,
              length: isOracle ? 30 : DEFAULT_PASSWORD_REQUIREMENTS.length
            }}
          />
        </Stack>
      </TabsContent>
    </Tabs>
  );
}

function MongoParameters() {
  const { createUserStatement } = ROTATION_TEMPLATES[useType()];
  return (
    <>
      <TextField
        name="parameters.username1"
        label="数据库用户名 1"
        placeholder="infisical_user_1"
      />
      <TextField
        name="parameters.username2"
        label="数据库用户名 2"
        placeholder="infisical_user_2"
      />
      <CreateUserStatementAlert statement={createUserStatement ?? ""} />
    </>
  );
}

function CredentialsMappings() {
  const { secretsMapping } = ROTATION_TEMPLATES[useType()];
  return (
    <SecretsMappingFields
      items={[
        { name: "Username", key: "username", placeholder: secretsMapping.username },
        { name: "Password", key: "password", placeholder: secretsMapping.password }
      ]}
    />
  );
}

function CredentialsReview() {
  const { control } = useRotationForm();
  const [parameters, mapping] = useWatch({ control, name: ["parameters", "secretsMapping"] });
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Database Username 1", parameters?.username1],
          ["Database Username 2", parameters?.username2]
        ]}
      />
      <ReviewSection
        label="密钥映射"
        items={[
          ["Username", mapping?.username],
          ["Password", mapping?.password]
        ]}
      />
    </>
  );
}

const sql: RotationViews = {
  Parameters: SqlParameters,
  Mappings: CredentialsMappings,
  Review: CredentialsReview
};

export const sqlRotationViews = {
  [SecretRotation.PostgresCredentials]: sql,
  [SecretRotation.MsSqlCredentials]: sql,
  [SecretRotation.MySqlCredentials]: sql,
  [SecretRotation.OracleDBCredentials]: sql,
  [SecretRotation.MongoDBCredentials]: {
    Parameters: MongoParameters,
    Mappings: CredentialsMappings,
    Review: CredentialsReview
  },
  [SecretRotation.ClickHouseCredentials]: {
    Parameters: MongoParameters,
    Mappings: CredentialsMappings,
    Review: CredentialsReview
  }
} satisfies Partial<Record<SecretRotation, RotationViews>>;

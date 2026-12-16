import { z } from "zod";

import { AppConnection } from "../enums";
import { TRootAppConnection } from "./root-connection";

export enum AzureADCSConnectionMethod {
  UsernamePassword = "username-password"
}

export const CreateAzureADCSConnectionSchema = z.object({
  adcsUrl: z.string().url().min(1, "ADCS URL 为必填项"),
  username: z.string().min(1, "用户名为必填项"),
  password: z.string().min(1, "密码为必填项")
});

export type TCreateAzureADCSConnection = z.infer<typeof CreateAzureADCSConnectionSchema>;

export type TAzureADCSConnection = TRootAppConnection & { app: AppConnection.AzureADCS } & {
  method: AzureADCSConnectionMethod.UsernamePassword;
  credentials: TCreateAzureADCSConnection;
};

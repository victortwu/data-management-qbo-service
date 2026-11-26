import * as cdk from 'aws-cdk-lib'
import { StageConfig } from '../config'
import { QboServiceStack } from './stacks/qbo-service-stack'

/** Instantiates one QboServiceStack per stage. Shared by bin/ and tests. */
export const createStacks = (app: cdk.App, stages: StageConfig[]): QboServiceStack[] =>
  stages.map(
    (stage) =>
      new QboServiceStack(app, `${stage.stageName}-DataMgmtQboServiceStack`, {
        stage,
        env: stage.env,
      }),
  )

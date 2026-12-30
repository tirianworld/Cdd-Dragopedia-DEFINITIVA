import { onRequestOptions as agentOptions, onRequestPost as agentPost } from "./agent";
import { CfPagesContext } from "../../../server/cfAiEngine";

export const onRequestOptions = agentOptions;

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  return agentPost(context);
};

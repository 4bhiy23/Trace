import { analyzeDbml } from "./dbml-analysis";

self.onmessage = (event: MessageEvent<string>) => {
  self.postMessage(analyzeDbml(event.data));
};

import { dbmlErrors, parseDbml, type DbmlModel } from "./dbml-model";

export type DbmlAnalysis = {
  source: string;
  model: DbmlModel | null;
  errors: ReturnType<typeof dbmlErrors>;
};

export function analyzeDbml(source: string): DbmlAnalysis {
  try {
    return { source, model: parseDbml(source), errors: [] };
  } catch (error) {
    return { source, model: null, errors: dbmlErrors(error) };
  }
}

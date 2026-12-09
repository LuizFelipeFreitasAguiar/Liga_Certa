import { neon, NeonQueryFunction } from '@neondatabase/serverless';

export function sql(databaseUrl: string): NeonQueryFunction<false, false> {
  return neon(databaseUrl);
}

export type Sql = NeonQueryFunction<false, false>;

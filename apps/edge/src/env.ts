export type Env = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  PUBLIC_BASE_URL: string;
  ASSETS?: Fetcher;
  LOGOS: R2Bucket;
};

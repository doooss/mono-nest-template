export type Env = 'production' | 'qa' | 'dev' | 'local';
export const toEnvType = (value: string): Env => {
  switch (value) {
    case 'production':
      return 'production';
    case 'qa':
      return 'qa';
    case 'dev':
      return 'dev';
    case 'local':
      return 'local';
    default:
      throw new Error(`Invalid value ${value}`);
  }
};

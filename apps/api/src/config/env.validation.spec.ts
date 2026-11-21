import {
  dropEmptyValues,
  envSchema,
  parseAllowedOrigins,
  validate,
} from './env.validation';

const prod = {
  NODE_ENV: 'production',
  ALLOWED_ORIGINS: 'https://a.example, https://b.example',
  SWAGGER_PASSWORD: 's3cret',
};

describe('env validation', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('parses a comma list of origins and drops blanks', () => {
    expect(
      parseAllowedOrigins(' https://a.example ,, https://b.example '),
    ).toEqual(['https://a.example', 'https://b.example']);
  });

  it('treats empty strings as unset so defaults still apply', () => {
    expect(dropEmptyValues({ PORT: '', A: 'x' })).toEqual({ A: 'x' });
    const env = validate({ PORT: '', SWAGGER_PASSWORD: '' });
    expect(env.PORT).toBe(3000);
    expect(env.SWAGGER_PASSWORD).toBe('admin');
  });

  it('accepts a valid production config with synchronize off by default', () => {
    const env = validate(prod);
    expect(env.DB_SYNCHRONIZE).toBe(false);
  });

  it('lets DB_SYNCHRONIZE override the default and rejects unknown flags', () => {
    expect(validate({ ...prod, DB_SYNCHRONIZE: 'true' }).DB_SYNCHRONIZE).toBe(
      true,
    );
    expect(validate({ DB_SYNCHRONIZE: '0' }).DB_SYNCHRONIZE).toBe(false);
    expect(() => validate({ DB_SYNCHRONIZE: 'yes' })).toThrow(
      'Invalid environment variables',
    );
  });

  it.each([
    ['missing origins', { ...prod, ALLOWED_ORIGINS: undefined }],
    ['wildcard origin', { ...prod, ALLOWED_ORIGINS: 'https://a.example,*' }],
    ['blank origin list', { ...prod, ALLOWED_ORIGINS: ' , ' }],
    ['default swagger password', { ...prod, SWAGGER_PASSWORD: undefined }],
  ])('rejects production with %s', (_, config) => {
    expect(envSchema.safeParse(config).success).toBe(false);
    expect(() => validate(config)).toThrow('Invalid environment variables');
  });

  it('rejects the default swagger password on any deployed env but allows "*" off production', () => {
    expect(() => validate({ NODE_ENV: 'qa' })).toThrow(
      'Invalid environment variables',
    );
    expect(
      validate({ NODE_ENV: 'dev', SWAGGER_PASSWORD: 'x' }).ALLOWED_ORIGINS,
    ).toBe('*');
  });
});

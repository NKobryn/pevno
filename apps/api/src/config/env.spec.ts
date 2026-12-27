import { validateEnv } from './env.js';

const good = {
  DATABASE_URL: 'postgresql://pevno:pevno@localhost:5434/pevno',
  REDIS_URL: 'redis://localhost:6380',
};

describe('validateEnv', () => {
  it('fills in the defaults and turns ports into numbers', () => {
    expect(validateEnv({ ...good, PORT: '8080' })).toMatchObject({
      API_PORT: 4200,
      PORT: 8080,
      CORS_ORIGIN: 'http://localhost:3200',
    });
  });

  it('names the variable that is wrong', () => {
    expect(() => validateEnv({ ...good, REDIS_URL: undefined })).toThrow(
      /REDIS_URL/,
    );
    // Easy to mix up when copying from a hosting dashboard.
    expect(() =>
      validateEnv({ ...good, DATABASE_URL: good.REDIS_URL }),
    ).toThrow(/DATABASE_URL/);
  });
});

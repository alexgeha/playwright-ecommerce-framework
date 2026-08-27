export interface TestUser {
  username: string;
  password: string;
  description: string;
}

export const PASSWORD = process.env.SAUCE_PASSWORD ?? 'secret_sauce';

export const USERS = {
  standard: {
    username: 'standard_user',
    password: PASSWORD,
    description: 'baseline account with no injected defects',
  },
  lockedOut: {
    username: 'locked_out_user',
    password: PASSWORD,
    description: 'account disabled server-side',
  },
  problem: {
    username: 'problem_user',
    password: PASSWORD,
    description: 'account with known UI defects injected',
  },
  performanceGlitch: {
    username: 'performance_glitch_user',
    password: PASSWORD,
    description: 'account with artificially delayed responses',
  },
} as const satisfies Record<string, TestUser>;

/** Negative login cases: bad credentials and empty-field validation. */
export const INVALID_LOGINS = [
  {
    title: 'unknown username',
    username: 'no_such_user',
    password: PASSWORD,
    expectedError: /Username and password do not match/i,
  },
  {
    title: 'correct username with wrong password',
    username: USERS.standard.username,
    password: 'wrong_password',
    expectedError: /Username and password do not match/i,
  },
  {
    title: 'empty username',
    username: '',
    password: PASSWORD,
    expectedError: /Username is required/i,
  },
  {
    title: 'empty password',
    username: USERS.standard.username,
    password: '',
    expectedError: /Password is required/i,
  },
  {
    title: 'both fields empty',
    username: '',
    password: '',
    expectedError: /Username is required/i,
  },
  {
    title: 'username with leading and trailing whitespace is not trimmed',
    username: `  ${USERS.standard.username}  `,
    password: PASSWORD,
    expectedError: /Username and password do not match/i,
  },
] as const;

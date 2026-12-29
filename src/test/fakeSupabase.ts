/**
 * A small stand-in for the Supabase server, used by the component and browser
 * tests, so they never touch the real project. It covers only what the app
 * asks for. The real server is tested in supabase/tests.
 */
export const FAKE_URL = 'https://supabase.test';
export const PASSWORD = 'invented-password-1';

interface FakeUser {
  id: string;
  email: string;
  password: string;
  passwordSet: boolean;
  name: string | null;
}

export interface FakeRequest {
  method: string;
  url: string;
  authorization: string;
  body: string;
}

interface FakeResponse {
  status: number;
  body: unknown;
}

const INVALID = {
  error_code: 'invalid_credentials',
  message: 'Invalid login credentials',
};

export class FakeSupabase {
  isDown = false;
  users: FakeUser[] = [
    {
      id: 'aaaaaaaa-0000-0000-0000-000000000000',
      email: 'anna@example.com',
      password: PASSWORD,
      passwordSet: true,
      name: 'Anna',
    },
    {
      id: 'bbbbbbbb-0000-0000-0000-000000000000',
      email: 'ben@example.com',
      password: 'temporary-password',
      passwordSet: false,
      name: null,
    },
  ];
  private tokens = new Map<string, FakeUser>();

  /** Creates a session, as it is saved on the device. */
  createSession(user = this.users[0]) {
    if (!user) throw new Error('No such user');
    const token = `token-${user.id}-${this.tokens.size}`;
    this.tokens.set(token, user);
    return {
      access_token: token,
      refresh_token: token,
      token_type: 'bearer',
      expires_in: 3600,
      user: this.describe(user),
    };
  }

  endAllSessions() {
    this.tokens.clear();
  }

  private describe(user: FakeUser) {
    return {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      app_metadata: {},
      user_metadata: { password_set: user.passwordSet },
      created_at: '2026-01-01T00:00:00Z',
    };
  }

  handle({ method, url, authorization, body }: FakeRequest): FakeResponse {
    if (this.isDown) return { status: 503, body: { message: 'Down' } };
    const { pathname, searchParams } = new URL(url);
    const data = (body ? JSON.parse(body) : {}) as Record<string, string>;

    if (pathname === '/auth/v1/token') {
      const user =
        searchParams.get('grant_type') === 'password'
          ? this.users.find(
              (u) => u.email === data.email && u.password === data.password,
            )
          : this.tokens.get(data.refresh_token ?? '');
      return user
        ? { status: 200, body: this.createSession(user) }
        : { status: 400, body: INVALID };
    }

    const token = authorization.replace('Bearer ', '');
    const user = this.tokens.get(token);
    if (!user) {
      return pathname.startsWith('/auth')
        ? {
            status: 403,
            body: { error_code: 'session_not_found', message: '' },
          }
        : { status: 401, body: { code: 'PGRST301', message: '' } };
    }
    switch (`${method} ${pathname}`) {
      case 'PUT /auth/v1/user':
        if (data.password === user.password) {
          return {
            status: 422,
            body: { error_code: 'same_password', message: '' },
          };
        }
        user.password = data.password ?? user.password;
        user.passwordSet = true;
        return { status: 200, body: this.describe(user) };
      case 'POST /auth/v1/logout':
        for (const [key, owner] of this.tokens) {
          const isAll = searchParams.get('scope') === 'global';
          if (key === token || (isAll && owner === user)) {
            this.tokens.delete(key);
          }
        }
        return { status: 204, body: null };
      case 'GET /rest/v1/settings':
        return {
          status: 200,
          body: user.name === null ? [] : [{ display_name: user.name }],
        };
      case 'PATCH /rest/v1/settings':
      case 'POST /rest/v1/rpc/set_up_user':
        user.name = data.display_name ?? null;
        return { status: 204, body: null };
      case 'POST /rest/v1/rpc/delete_my_user':
        this.users = this.users.filter((u) => u !== user);
        this.endAllSessions();
        return { status: 204, body: null };
      default:
        return { status: 404, body: { message: `${method} ${pathname}` } };
    }
  }
}

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from '../app/login/page';
import { AuthProvider } from '../lib/auth/auth-context';

const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

// jsdom has no Response constructor; a minimal stub covers what the client uses.
const jsonResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

const tokenPair = {
  accessToken: 'access-token-abc',
  expiresInSeconds: 600,
  refreshToken: 'refresh-token-that-is-long-enough',
  refreshExpiresAt: '2026-09-15T00:00:00.000Z',
  userId: 'user-1',
};

describe('OTP login flow', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    window.localStorage.clear();
    push.mockClear();
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  const renderLogin = () =>
    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

  it('rejects a phone number that does not match the +91 mobile format', async () => {
    renderLogin();
    await userEvent.type(screen.getByLabelText('Mobile number'), '+911234567890');
    await userEvent.click(screen.getByRole('button', { name: 'Send verification code' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('+91 format');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the OTP with the chosen purpose and then verifies with a device object', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ expiresInSeconds: 300 }))
      .mockResolvedValueOnce(jsonResponse(tokenPair));

    renderLogin();
    await userEvent.type(screen.getByLabelText('Mobile number'), '+919876543210');
    await userEvent.click(screen.getByLabelText('Register'));
    await userEvent.click(screen.getByRole('button', { name: 'Send verification code' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [sendUrl, sendInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(sendUrl).toBe('http://localhost:3000/api/v1/auth/otp/send');
    expect(JSON.parse(sendInit.body as string)).toEqual({
      phone: '+919876543210',
      purpose: 'REGISTRATION',
    });

    await userEvent.type(await screen.findByLabelText('Verification code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [verifyUrl, verifyInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(verifyUrl).toBe('http://localhost:3000/api/v1/auth/otp/verify');
    const verifyBody = JSON.parse(verifyInit.body as string) as {
      phone: string;
      code: string;
      device: { installationId: string };
    };
    expect(verifyBody.phone).toBe('+919876543210');
    expect(verifyBody.code).toBe('123456');
    // The API requires an installationId of 8-128 chars; nothing extra is sent.
    expect(verifyBody.device.installationId.length).toBeGreaterThanOrEqual(8);
    expect(Object.keys(verifyBody)).toEqual(['phone', 'code', 'device']);

    // The session is established from the returned pair and the user moves on.
    await waitFor(() => expect(push).toHaveBeenCalledWith('/consents'));
    const stored = JSON.parse(window.localStorage.getItem('lending.session') as string) as Record<
      string,
      string
    >;
    expect(stored.accessToken).toBe(tokenPair.accessToken);
    expect(stored.refreshToken).toBe(tokenPair.refreshToken);
    expect(stored.userId).toBe(tokenPair.userId);

    // The installation id persists so the same browser is a stable device.
    expect(window.localStorage.getItem('lending.installationId')).toBe(
      verifyBody.device.installationId,
    );
  });

  it('surfaces the structured API error message on a failed verification', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ expiresInSeconds: 300 }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: 'OTP_INVALID',
              message: 'That verification code is not valid.',
              requestId: 'req-1',
            },
          },
          401,
        ),
      );

    renderLogin();
    await userEvent.type(screen.getByLabelText('Mobile number'), '+919876543210');
    await userEvent.click(screen.getByRole('button', { name: 'Send verification code' }));
    await userEvent.type(await screen.findByLabelText('Verification code'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That verification code is not valid.',
    );
    expect(window.localStorage.getItem('lending.session')).toBeNull();
  });
});

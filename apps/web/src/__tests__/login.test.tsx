import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from '../app/login/page';
import { loadTokens } from '../lib/auth/storage';

const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

const jsonResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

const tokenPair = {
  accessToken: 'access-token-1',
  expiresInSeconds: 600,
  refreshToken: 'refresh-token-1',
  refreshExpiresAt: '2027-01-01T00:00:00.000Z',
  userId: 'user-1',
};

describe('OTP login flow', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    localStorage.clear();
    push.mockClear();
    fetchMock = jest.fn();
    global.fetch = fetchMock as typeof fetch;
  });

  it('rejects a phone number that is not an Indian +91 mobile', async () => {
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText('Mobile number'), '+12025550123');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('+91 format');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the OTP with the chosen purpose and exactly the allowed fields', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ expiresInSeconds: 300 }));
    render(<LoginPage />);

    await userEvent.type(screen.getByLabelText('Mobile number'), '+919876543210');
    await userEvent.click(screen.getByLabelText('I am new here'));
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));

    await screen.findByLabelText('6-digit code');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/auth/otp/send');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ phone: '+919876543210', purpose: 'REGISTRATION' });
  });

  it('verifies the code with a stable installation id and stores the token pair', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ expiresInSeconds: 300 }))
      .mockResolvedValueOnce(jsonResponse(tokenPair));
    render(<LoginPage />);

    await userEvent.type(screen.getByLabelText('Mobile number'), '+919876543210');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await userEvent.type(await screen.findByLabelText('6-digit code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/consents'));

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/v1/auth/otp/verify');
    const body = JSON.parse(init.body);
    expect(body.phone).toBe('+919876543210');
    expect(body.code).toBe('123456');
    expect(body.device.installationId).toEqual(expect.any(String));
    expect(body.device.installationId.length).toBeGreaterThanOrEqual(8);
    expect(body.device.installationId.length).toBeLessThanOrEqual(128);
    // The same installation id must be reused on the next login from this browser.
    expect(localStorage.getItem('lending.installationId')).toBe(body.device.installationId);

    const stored = loadTokens();
    expect(stored?.accessToken).toBe('access-token-1');
    expect(stored?.refreshToken).toBe('refresh-token-1');
  });

  it('shows the server message when the code is rejected', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ expiresInSeconds: 300 }))
      .mockResolvedValueOnce(
        jsonResponse(
          { code: 'OTP_INVALID', message: 'That verification code is not valid.' },
          401,
        ),
      );
    render(<LoginPage />);

    await userEvent.type(screen.getByLabelText('Mobile number'), '+919876543210');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await userEvent.type(await screen.findByLabelText('6-digit code'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That verification code is not valid.',
    );
    expect(loadTokens()).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

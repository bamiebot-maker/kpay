import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ErrorBoundary from './ErrorBoundary.jsx';
import OfflineBanner, { getConnectivityBannerState } from './OfflineBanner.jsx';

describe('ErrorBoundary', () => {
  it('derives error state from thrown child errors and resets via handleRecover', () => {
    const derived = ErrorBoundary.getDerivedStateFromError(new Error('Boom!'));
    expect(derived.hasError).toBe(true);
    expect(derived.error?.message).toBe('Boom!');

    const instance = new ErrorBoundary({ children: <span>Healthy UI</span> });
    instance.state = derived;
    const fallbackHtml = renderToStaticMarkup(instance.render());
    expect(fallbackHtml).toContain('Something went wrong');
    expect(fallbackHtml).toContain('Boom!');
    expect(fallbackHtml).toContain('Recover');
    expect(fallbackHtml).toContain('Reload Page');

    let nextState = null;
    instance.setState = (updater) => {
      nextState = typeof updater === 'function' ? updater(instance.state) : updater;
    };
    instance.handleRecover();
    expect(nextState).toEqual({ hasError: false, error: null });
  });

  it('renders children normally when no error has occurred', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <div>Active KPay Workspace</div>
      </ErrorBoundary>
    );
    expect(html).toContain('Active KPay Workspace');
    expect(html).not.toContain('Something went wrong');
  });
});

describe('OfflineBanner', () => {
  it('returns hidden state when online and Horizon is reachable', () => {
    expect(getConnectivityBannerState({ isOnline: true, horizonReachable: true })).toEqual({
      visible: false,
      kind: null,
      message: '',
    });
    const html = renderToStaticMarkup(<OfflineBanner isOnline={true} horizonReachable={true} />);
    expect(html).toBe('');
  });

  it('renders offline warning when navigator is offline', () => {
    const html = renderToStaticMarkup(<OfflineBanner isOnline={false} horizonReachable={true} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('appear to be offline');
  });

  it('renders Horizon unreachable warning when online but Horizon fails', () => {
    const html = renderToStaticMarkup(<OfflineBanner isOnline={true} horizonReachable={false} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Horizon Testnet is currently unreachable');
  });
});

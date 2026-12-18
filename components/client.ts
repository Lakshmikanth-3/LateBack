'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrderView } from '@/lib/orders.ts';
import type { Links } from './demo.tsx';

async function request<T>(path: string, token: string | null, body?: object): Promise<T> {
  const send = () => fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  // A dropped connection or a gateway error means the request may never have arrived, so try twice more.
  // Every action is safe to repeat: the server checks the order's state before it changes anything.
  let response: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await send().catch(() => null);
    if (response && response.status < 502) break;
    await new Promise((done) => setTimeout(done, 1000 * (attempt + 1)));
  }
  if (!response) throw new Error('Could not reach the server. Check your internet and try again.');
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw Object.assign(new Error(data.error ?? 'Could not reach the server. Try again.'), { status: response.status });
  return data;
}
export const createOrder = (body: object) => request<{ id: string; links: Links }>('/api/orders', null, body);

/** Read an order with another of its links. */
export const readOrder = (id: string, link: string) => request<OrderView>(`/api/orders/${id}`, link.split('#')[1]);

/** The private part of the link sits after "#", so it never reaches server logs. */
const linkToken = () => window.location.hash.slice(1);

export type SavedOrder = { id: string; role: OrderView['role']; link: string; item: string; seller: string; savedAt: number };
const SAVED = 'lateback-orders';

/** Orders opened in this browser, newest first. Kept on this device only, never sent anywhere. */
export const savedOrders = (): SavedOrder[] => JSON.parse(localStorage.getItem(SAVED) ?? '[]') as SavedOrder[];

function remember(order: OrderView) {
  if (window.location.pathname.startsWith('/receipt')) return;
  const link = window.location.pathname + window.location.hash;
  const rest = savedOrders().filter((saved) => !(saved.id === order.id && saved.role === order.role));
  const entry = { id: order.id, role: order.role, link, item: order.item, seller: order.seller, savedAt: Date.now() };
  localStorage.setItem(SAVED, JSON.stringify([entry, ...rest].slice(0, 60)));
}

export const forgetOrders = () => localStorage.removeItem(SAVED);

/** Loads an order every second. `now` follows the server clock, never the phone's. */
export function useOrder<T extends OrderView = OrderView>(id: string, suffix = '') {
  const [order, setOrder] = useState<T | null>(null);
  const [now, setNow] = useState(0);
  const [linkError, setLinkError] = useState('');
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const offset = useRef(0);
  const fastRef = useRef(true);

  const accept = useCallback((next: T) => {
    remember(next);
    fastRef.current = next.fast;
    offset.current = next.now - Date.now();
    setNow(next.now);
    setOrder(next);
    setOffline(false);
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const next = await request<T>(`/api/orders/${id}${suffix}`, linkToken());
        if (stopped) return;
        const page = window.location.pathname.split('/')[1];
        const expected = ({ seller: 'seller', order: 'customer', staff: 'staff' } as Record<string, string>)[page];
        if (expected && next.role !== expected) return setLinkError('This link is for a different view of the order.');
        accept(next);
        if (next.finished && suffix) return;
      } catch (problem) {
        if (stopped) return;
        const { status, message } = problem as Error & { status?: number };
        if (status && status < 500) return setLinkError(message);
        setOffline(true);
      }
      timer = setTimeout(load, fastRef.current ? 1000 : 3000);
    };
    void load();
    const clock = setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => { stopped = true; clearTimeout(timer); clearInterval(clock); };
  }, [id, suffix, accept]);

  const act = async (action: string, body: object = {}) => {
    setBusy(true);
    setError('');
    try {
      accept(await request<T>(`/api/orders/${id}/${action}`, linkToken(), body));
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { order, now, linkError, offline, error, busy, act };
}

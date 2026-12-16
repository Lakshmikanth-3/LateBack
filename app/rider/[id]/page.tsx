'use client';
import jsQR from 'jsqr';
import { use, useEffect, useRef, useState } from 'react';
import { readOrder, useOrder } from '@/components/client.ts';
import { useDemo } from '@/components/demo.tsx';
import { Finished, LiveStatus, Problem, Shell, Waiting, countdown } from '@/components/ui.tsx';

function Scanner({ onCode, onFail }: { onCode: (code: string) => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onCode, onFail });
  useEffect(() => { callbacks.current = { onCode, onFail }; });
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    const stop = () => { stopped = true; clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()); };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) return stop();
        const element = video.current!;
        element.srcObject = stream;
        await element.play();
        const canvas = document.createElement('canvas');
        const draw = canvas.getContext('2d', { willReadFrequently: true })!;
        timer = setInterval(() => {
          if (!element.videoWidth) return;
          canvas.width = element.videoWidth;
          canvas.height = element.videoHeight;
          draw.drawImage(element, 0, 0);
          const image = draw.getImageData(0, 0, canvas.width, canvas.height);
          const found = jsQR(image.data, image.width, image.height);
          if (found?.data) { stop(); callbacks.current.onCode(found.data); }
        }, 200);
      } catch {
        if (!stopped) callbacks.current.onFail();
      }
    })();
    return stop;
  }, []);
  return <video ref={video} muted playsInline aria-label="Camera view" />;
}

export default function Rider({ params }: { params: Promise<{ id: string }> }) {
  const { order, now, linkError, offline, error, busy, act } = useOrder(use(params).id);
  const demo = useDemo(order?.id ?? '-');
  const [mode, setMode] = useState<'start' | 'scan' | 'type' | 'claim'>('start');
  const [cameraFailed, setCameraFailed] = useState(false);
  const [code, setCode] = useState('');
  const [shareLocation, setShareLocation] = useState(false);
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;

  /** Trying the demo alone, there is no second phone to scan. */
  const useCustomerCode = async () => {
    const customer = await readOrder(order.id, demo!.links.customer);
    await act('confirm', { code: customer.code });
  };
  const claim = async () => {
    const location = shareLocation ? await new Promise<object | null>((resolve) =>
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }), () => resolve(null), { timeout: 5000 })) : null;
    if (await act('arrived', { location })) setMode('start');
  };
  return (
    <Shell order={order} offline={offline}>
      {(order.state === 'Created' || order.state === 'Holding') && <><h1>Not ready yet</h1><p>The customer hasn’t paid. This page updates by itself when they do.</p></>}
      {order.state === 'ArrivalClaimed' && <>
        <LiveStatus order={order} now={now} />
        <p role="status">Your arrival time is saved. Waiting for the customer to answer: {countdown(order.answerBy!, now, order.minuteMs)}</p>
      </>}
      {(order.state === 'Active' || order.state === 'Late') && <>
        <LiveStatus order={order} now={now} />
        {mode === 'start' && <>
          {demo && <button disabled={busy} onClick={useCustomerCode}>Use the customer’s code (demo)</button>}
          <button className={demo ? 'quiet' : undefined} onClick={() => { setCameraFailed(false); setMode('scan'); }}>Scan the customer’s code</button>
          <button className="quiet" onClick={() => setMode('claim')}>I’ve arrived, but no code</button>
        </>}
        {mode === 'scan' && <>
          <Scanner onCode={(found) => { setMode('start'); void act('confirm', { code: found }); }} onFail={() => { setCameraFailed(true); setMode('type'); }} />
          <button className="quiet" onClick={() => setMode('type')}>Type the code instead</button>
        </>}
        {mode === 'type' && (
          <form onSubmit={(event) => { event.preventDefault(); void act('confirm', { code }); }}>
            {cameraFailed && <p>The camera isn’t available. Type the code under the customer’s QR code.</p>}
            <label>Customer’s code<input value={code} onChange={(event) => setCode(event.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} required /></label>
            <button disabled={busy}>Confirm arrival</button>
            <button type="button" className="quiet" onClick={() => setMode('start')}>Back</button>
          </form>
        )}
        {mode === 'claim' && <div className="ask">
          <p>We save the time now and ask the customer. They have 5 minutes to answer, and no answer counts as yes.</p>
          <label className="check"><input type="checkbox" checked={shareLocation} onChange={(event) => setShareLocation(event.target.checked)} />
            <span>Share my location with the customer<br /><small>Optional. Deleted once this is settled.</small></span></label>
          <div className="pair"><button disabled={busy} onClick={claim}>I’ve arrived</button>
            <button className="quiet" onClick={() => setMode('start')}>Back</button></div>
        </div>}
      </>}
      <Problem text={error} />
      {(order.state === 'Delivered' || order.state === 'Cancelled') && <Finished order={order} />}
    </Shell>
  );
}

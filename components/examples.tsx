import { SHANNONS } from '@/lib/money.ts';
import type { Unit } from '@/lib/rules.ts';

export const PRICE = 50 * SHANNONS;
export const GUARANTEE = 10 * SHANNONS;

/** Sample promises from different kinds of business. Times show an order, one unit late, and 12 units late. */
export type Example = {
  name: string; item: string; seller: string; promise: number; unit: Unit;
  times: [string, string, string]; held: string; done: string;
};
export const examples: Example[] = [
  { name: 'Home repair', item: 'Boiler repair visit', seller: 'Sample Repairs', promise: 60, unit: 'minute', times: ['4:00 PM', '5:01 PM', '5:12 PM'],
    held: 'The plumber said “I’ll be there by 5”. They can see your money is there, but can’t take it yet.', done: 'The plumber turns up.' },
  { name: 'Parcel', item: 'Parcel to your door', seller: 'Sample Couriers', promise: 120, unit: 'minute', times: ['1:00 PM', '3:01 PM', '3:12 PM'],
    held: 'The courier said “It will arrive by 3”. They can see your money is there, but can’t take it yet.', done: 'The parcel arrives.' },
  { name: 'Tailoring', item: 'Suit alteration', seller: 'Sample Tailor', promise: 48, unit: 'hour', times: ['Sat 9 AM', 'Mon 10 AM', 'Mon 9 PM'],
    held: 'The tailor said “It will be ready by Monday at 9”. They can see your money is there, but can’t take it yet.', done: 'The suit is ready.' },
  { name: 'Design work', item: 'Event poster design', seller: 'Sample Studio', promise: 24, unit: 'hour', times: ['Thu 9 AM', 'Fri 10 AM', 'Fri 9 PM'],
    held: 'The designer said “You’ll have it by Friday at 9”. They can see your money is there, but can’t take it yet.', done: 'The poster is handed over.' },
  { name: 'Food', item: 'Lunch for six', seller: 'Sample Kitchen', promise: 45, unit: 'minute', times: ['12:15 PM', '1:01 PM', '1:12 PM'],
    held: 'The kitchen said “Lunch by 1”. They can see your money is there, but can’t take it yet.', done: 'Lunch arrives.' },
];

export function ExamplePicker({ value, onPick }: { value: Example | null; onPick: (example: Example) => void }) {
  return (
    <div className="chips" role="group" aria-label="Kind of promise">
      {examples.map((example) => (
        <button key={example.name} type="button" aria-pressed={example === value} onClick={() => onPick(example)}>{example.name}</button>
      ))}
    </div>
  );
}

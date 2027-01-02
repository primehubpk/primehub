import { KIDS_SIZES, LADIES_SIZES } from '@/lib/sizes';

const GROUPS = [{ name: 'Ladies sab', sizes: LADIES_SIZES }, { name: 'Bachi sab', sizes: KIDS_SIZES }];

/** The bangle sizes to tick, one by one or all of a kind. */
export default function SizePicker({ sizes, onChange }: { sizes: string[]; onChange: (sizes: string[]) => void }) {
  const toggle = (group: string[]) => onChange(group.every((size) => sizes.includes(size)) ? sizes.filter((size) => !group.includes(size)) : [...new Set([...sizes, ...group])]);
  return (
    <div>
      <p className="mb-1.5 font-bold">Sizes <span className="ml-1 text-sm font-normal text-muted">Jewellery ya bag par khali chhor dein.</span></p>
      {GROUPS.map((group) => (
        <div key={group.name} className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => toggle(group.sizes)} className="chip border-transparent px-1 text-mor underline underline-offset-4">{group.name}</button>
          {group.sizes.map((size) => <button key={size} type="button" aria-pressed={sizes.includes(size)} onClick={() => toggle([size])} className={`chip min-w-[52px] ${sizes.includes(size) ? 'border-mor bg-mor text-white' : 'border-ink/25 bg-white'}`}>{size}</button>)}
        </div>
      ))}
    </div>
  );
}

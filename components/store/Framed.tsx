import Photo from './Photo';

/**
 * A whole photo inside a frame of another shape. What is left over shows the same photo again,
 * soft and out of focus, so rows stay level and nothing is ever cut off.
 */
export default function Framed({ src, alt, ratio, frame = 1, fill = false, eager = false, className = '' }: { src: string; alt: string; ratio: number; frame?: number; /** Takes the height of the box around it instead of a shape of its own. */ fill?: boolean; eager?: boolean; className?: string }) {
  const fits = !fill && Math.abs(Math.log(ratio / frame)) < 0.02;
  return (
    <span className={`relative block w-full overflow-hidden bg-blush ${className}`} style={fill ? { height: '100%' } : { aspectRatio: frame }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the same ready-made file, only as a soft ground */}
      {!fits && src && <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full scale-125 object-cover opacity-55 blur-xl" />}
      <span className="fit absolute inset-0"><Photo src={src} alt={alt} ratio={ratio} eager={eager} className="!bg-transparent" /></span>
    </span>
  );
}

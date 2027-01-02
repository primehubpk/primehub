import Photo from './Photo';

/** A whole photo inside a frame of another shape. What is left over stays plain and light, so the design alone is seen and nothing is ever cut off. */
export default function Framed({ src, alt, ratio, frame = 1, fill = false, eager = false, className = '' }: { src: string; alt: string; ratio: number; frame?: number; /** Takes the height of the box around it instead of a shape of its own. */ fill?: boolean; eager?: boolean; className?: string }) {
  return (
    <span className={`relative block w-full overflow-hidden bg-blush ${className}`} style={fill ? { height: '100%' } : { aspectRatio: frame }}>
      <span className="fit absolute inset-0"><Photo full src={src} alt={alt} ratio={ratio} eager={eager} className="!bg-transparent" /></span>
    </span>
  );
}

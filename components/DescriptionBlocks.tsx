import { parseDescriptionBlocks } from '../src/description-blocks';

export default function DescriptionBlocks({ text, className }: {
  readonly text: string;
  readonly className?: string;
}) {
  const blocks = parseDescriptionBlocks(text);
  if (!blocks.length) return null;

  return <div className={className ? `description-blocks ${className}` : 'description-blocks'}>
    {blocks.map((block, index) => block.type === 'list' ? (
      <ul key={index}>
        {block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
      </ul>
    ) : <p key={index}>{block.text}</p>)}
  </div>;
}

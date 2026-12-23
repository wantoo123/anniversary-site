import { ArrowUpRight, MusicNotes } from '@phosphor-icons/react'
import type { GiftBlock } from '../lib/gift'

export default function LetterBlocks({ blocks }: { blocks: GiftBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'text':
            return (
              <p key={index} className="letter-text">
                {block.text}
              </p>
            )
          case 'quote':
            return (
              <blockquote key={index} className="letter-quote">
                <p>{block.text}</p>
                {block.cite ? <cite>{block.cite}</cite> : null}
              </blockquote>
            )
          case 'photo':
            return (
              <figure
                key={index}
                className="letter-photo"
                style={{ transform: `rotate(${block.tilt ?? -1.2}deg)` }}
              >
                <span className="letter-photo__tape letter-photo__tape--left" aria-hidden="true" />
                <span className="letter-photo__tape letter-photo__tape--right" aria-hidden="true" />
                <img
                  className="letter-photo__img"
                  src={block.src}
                  alt={block.alt}
                  loading="lazy"
                  decoding="async"
                  style={{ aspectRatio: block.aspect ?? '4 / 3' }}
                />
                {block.caption ? <figcaption>{block.caption}</figcaption> : null}
              </figure>
            )
          case 'song':
            return (
              <div key={index} className="letter-song">
                <span className="letter-song__icon" aria-hidden="true">
                  <MusicNotes size={18} weight="bold" />
                </span>
                <div className="letter-song__body">
                  <p className="letter-song__title">
                    《{block.title}》<span>{block.artist}</span>
                  </p>
                  {block.note ? <p className="letter-song__note">{block.note}</p> : null}
                  {block.url ? (
                    <a className="letter-song__link" href={block.url} target="_blank" rel="noreferrer">
                      去听这首
                      <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            )
          default:
            return null
        }
      })}
    </>
  )
}

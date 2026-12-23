type WaxSealProps = {
  char: string
  tone?: 'wax' | 'ink'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export default function WaxSeal({ char, tone = 'wax', size = 'md', className }: WaxSealProps) {
  const classes = ['wax-seal', `wax-seal--${size}`, `wax-seal--${tone}`, className].filter(Boolean).join(' ')

  return (
    <span className={classes} aria-hidden="true">
      <span className="wax-seal__disc">
        <span className="wax-seal__char">{char}</span>
      </span>
    </span>
  )
}

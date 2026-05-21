import { useEffect, useState, useRef, useMemo, useCallback } from 'react'
import { motion, type HTMLMotionProps } from 'motion/react'

const styles = {
  wrapper: {
    display: 'inline-block',
    whiteSpace: 'pre-wrap',
  },
  srOnly: {
    position: 'absolute' as const,
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0,0,0,0)',
    border: 0,
  },
}

type DecryptedTextProps = HTMLMotionProps<'span'> & {
  text: string
  speed?: number
  maxIterations?: number
  sequential?: boolean
  revealDirection?: 'start' | 'end' | 'center'
  useOriginalCharsOnly?: boolean
  characters?: string
  className?: string
  parentClassName?: string
  encryptedClassName?: string
  animateOn?: 'view' | 'hover' | 'inViewHover' | 'click'
  clickMode?: 'once' | 'toggle'
}

type Direction = 'forward' | 'reverse'

export default function DecryptedText({
  text,
  speed = 50,
  maxIterations = 10,
  sequential = false,
  revealDirection = 'start',
  useOriginalCharsOnly = false,
  characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+',
  className = '',
  parentClassName = '',
  encryptedClassName = '',
  animateOn = 'hover',
  clickMode = 'once',
  ...props
}: DecryptedTextProps) {
  const [displayText, setDisplayText] = useState(text)
  const [isAnimating, setIsAnimating] = useState(false)
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(new Set())
  const [hasAnimated, setHasAnimated] = useState(false)
  const [isDecrypted, setIsDecrypted] = useState(animateOn !== 'click')
  const [direction, setDirection] = useState<Direction>('forward')
  const containerRef = useRef<HTMLSpanElement>(null)
  const orderRef = useRef<number[]>([])
  const pointerRef = useRef(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const availableChars = useMemo(() => {
    return useOriginalCharsOnly
      ? Array.from(new Set(text.split(''))).filter((char) => char !== ' ')
      : characters.split('')
  }, [characters, text, useOriginalCharsOnly])

  const shuffleText = useCallback(
    (originalText: string, currentRevealed: Set<number>) =>
      originalText
        .split('')
        .map((char, index) => {
          if (char === ' ') {
            return ' '
          }

          if (currentRevealed.has(index)) {
            return originalText[index]
          }

          return availableChars[Math.floor(Math.random() * availableChars.length)]
        })
        .join(''),
    [availableChars],
  )

  const computeOrder = useCallback(
    (length: number) => {
      const order: number[] = []

      if (revealDirection === 'start') {
        for (let index = 0; index < length; index += 1) {
          order.push(index)
        }
        return order
      }

      if (revealDirection === 'end') {
        for (let index = length - 1; index >= 0; index -= 1) {
          order.push(index)
        }
        return order
      }

      const middle = Math.floor(length / 2)
      let offset = 0

      while (order.length < length) {
        if (offset % 2 === 0) {
          const index = middle + offset / 2
          if (index >= 0 && index < length) {
            order.push(index)
          }
        } else {
          const index = middle - Math.ceil(offset / 2)
          if (index >= 0 && index < length) {
            order.push(index)
          }
        }

        offset += 1
      }

      return order.slice(0, length)
    },
    [revealDirection],
  )

  const fillAllIndices = useCallback(() => {
    const collection = new Set<number>()
    for (let index = 0; index < text.length; index += 1) {
      collection.add(index)
    }
    return collection
  }, [text.length])

  const removeRandomIndices = useCallback((collection: Set<number>, count: number) => {
    const next = Array.from(collection)
    for (let index = 0; index < count && next.length > 0; index += 1) {
      const randomIndex = Math.floor(Math.random() * next.length)
      next.splice(randomIndex, 1)
    }
    return new Set(next)
  }, [])

  const encryptInstantly = useCallback(() => {
    const empty = new Set<number>()
    setRevealedIndices(empty)
    setDisplayText(shuffleText(text, empty))
    setIsDecrypted(false)
  }, [shuffleText, text])

  const triggerDecrypt = useCallback(() => {
    if (sequential) {
      orderRef.current = computeOrder(text.length)
      pointerRef.current = 0
    }

    setRevealedIndices(new Set())
    setDirection('forward')
    setIsAnimating(true)
  }, [computeOrder, sequential, text.length])

  const triggerReverse = useCallback(() => {
    const filled = fillAllIndices()

    if (sequential) {
      orderRef.current = computeOrder(text.length).slice().reverse()
      pointerRef.current = 0
    }

    setRevealedIndices(filled)
    setDisplayText(shuffleText(text, filled))
    setDirection('reverse')
    setIsAnimating(true)
  }, [computeOrder, fillAllIndices, sequential, shuffleText, text, text.length])

  useEffect(() => {
    if (!isAnimating) {
      return
    }

    let currentIteration = 0

    const getNextIndex = (collection: Set<number>) => {
      if (revealDirection === 'start') {
        return collection.size
      }

      if (revealDirection === 'end') {
        return text.length - 1 - collection.size
      }

      const middle = Math.floor(text.length / 2)
      const offset = Math.floor(collection.size / 2)
      const candidate = collection.size % 2 === 0 ? middle + offset : middle - offset - 1

      if (candidate >= 0 && candidate < text.length && !collection.has(candidate)) {
        return candidate
      }

      for (let index = 0; index < text.length; index += 1) {
        if (!collection.has(index)) {
          return index
        }
      }

      return 0
    }

    intervalRef.current = setInterval(() => {
      setRevealedIndices((previous) => {
        if (sequential) {
          if (direction === 'forward') {
            if (previous.size < text.length) {
              const nextIndex = getNextIndex(previous)
              const next = new Set(previous)
              next.add(nextIndex)
              setDisplayText(shuffleText(text, next))
              return next
            }

            clearInterval(intervalRef.current ?? undefined)
            setIsAnimating(false)
            setIsDecrypted(true)
            return previous
          }

          if (pointerRef.current < orderRef.current.length) {
            const indexToRemove = orderRef.current[pointerRef.current]
            pointerRef.current += 1
            const next = new Set(previous)
            next.delete(indexToRemove)
            setDisplayText(shuffleText(text, next))

            if (next.size === 0) {
              clearInterval(intervalRef.current ?? undefined)
              setIsAnimating(false)
              setIsDecrypted(false)
            }

            return next
          }

          clearInterval(intervalRef.current ?? undefined)
          setIsAnimating(false)
          setIsDecrypted(false)
          return previous
        }

        if (direction === 'forward') {
          setDisplayText(shuffleText(text, previous))
          currentIteration += 1

          if (currentIteration >= maxIterations) {
            clearInterval(intervalRef.current ?? undefined)
            setIsAnimating(false)
            setDisplayText(text)
            setIsDecrypted(true)
          }

          return previous
        }

        const current = previous.size === 0 ? fillAllIndices() : previous
        const removeCount = Math.max(1, Math.ceil(text.length / Math.max(1, maxIterations)))
        const next = removeRandomIndices(current, removeCount)
        setDisplayText(shuffleText(text, next))
        currentIteration += 1

        if (next.size === 0 || currentIteration >= maxIterations) {
          clearInterval(intervalRef.current ?? undefined)
          setIsAnimating(false)
          setIsDecrypted(false)
          setDisplayText(shuffleText(text, new Set()))
          return new Set()
        }

        return next
      })
    }, speed)

    return () => clearInterval(intervalRef.current ?? undefined)
  }, [
    direction,
    fillAllIndices,
    isAnimating,
    maxIterations,
    removeRandomIndices,
    revealDirection,
    sequential,
    shuffleText,
    speed,
    text,
  ])

  const handleClick = () => {
    if (animateOn !== 'click') {
      return
    }

    if (clickMode === 'once') {
      if (!isDecrypted) {
        setDirection('forward')
        triggerDecrypt()
      }
      return
    }

    if (isDecrypted) {
      triggerReverse()
    } else {
      setDirection('forward')
      triggerDecrypt()
    }
  }

  const triggerHoverDecrypt = useCallback(() => {
    if (!isAnimating) {
      setRevealedIndices(new Set())
      setIsDecrypted(false)
      setDisplayText(text)
      setDirection('forward')
      setIsAnimating(true)
    }
  }, [isAnimating, text])

  const resetToPlainText = useCallback(() => {
    clearInterval(intervalRef.current ?? undefined)
    setIsAnimating(false)
    setRevealedIndices(new Set())
    setDisplayText(text)
    setIsDecrypted(true)
    setDirection('forward')
  }, [text])

  useEffect(() => {
    if (animateOn !== 'view' && animateOn !== 'inViewHover') {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasAnimated) {
            triggerDecrypt()
            setHasAnimated(true)
          }
        })
      },
      {
        threshold: 0.1,
      },
    )

    const current = containerRef.current

    if (current) {
      observer.observe(current)
    }

    return () => {
      if (current) {
        observer.unobserve(current)
      }
    }
  }, [animateOn, hasAnimated, triggerDecrypt])

  useEffect(() => {
    if (animateOn === 'click') {
      encryptInstantly()
    } else {
      setDisplayText(text)
      setIsDecrypted(true)
    }

    setRevealedIndices(new Set())
    setDirection('forward')
  }, [animateOn, encryptInstantly, text])

  const animateProps =
    animateOn === 'hover' || animateOn === 'inViewHover'
      ? {
          onMouseEnter: triggerHoverDecrypt,
          onMouseLeave: resetToPlainText,
        }
      : animateOn === 'click'
        ? {
            onClick: handleClick,
          }
        : {}

  return (
    <motion.span
      className={parentClassName}
      ref={containerRef}
      style={styles.wrapper}
      {...animateProps}
      {...props}
    >
      <span style={styles.srOnly}>{displayText}</span>
      <span aria-hidden="true">
        {displayText.split('').map((char, index) => {
          const visible = revealedIndices.has(index) || (!isAnimating && isDecrypted)

          return (
            <span key={index} className={visible ? className : encryptedClassName}>
              {char}
            </span>
          )
        })}
      </span>
    </motion.span>
  )
}

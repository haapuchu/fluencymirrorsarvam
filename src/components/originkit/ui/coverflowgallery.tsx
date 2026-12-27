/* eslint-disable */
// Originkit — props baked into the default export.
"use client"

import {
    useState,
    useEffect,
    useCallback,
    useRef,
    type CSSProperties,
} from "react"
const useIsStaticRenderer = () => false

interface Slide {
    image?: { src?: string; srcSet?: string; alt?: string }
    title?: string
}

type AutoplayDir = "leftToRight" | "rightToLeft"
type TitleCorner = "topLeft" | "topRight" | "bottomLeft" | "bottomRight"

interface Smooth3DSlideshowProps {
    slides?: Slide[]
    cardWidth?: number
    cardHeight?: number
    radius?: number
    tilt?: number
    sideTilt?: number
    gap?: number
    opacity?: number
    transition?: any
    autoplay?: boolean
    autoplayDirection?: AutoplayDir
    showTitle?: boolean
    titleFont?: CSSProperties
    titleColor?: string
    titlePosition?: {
        position?: TitleCorner
        paddingLeft?: number
        paddingRight?: number
        paddingTop?: number
        paddingBottom?: number
    }
    activeIndex?: number
    onActiveChange?: (index: number) => void
    cardBackgroundColor?: string
    cardBoxShadow?: string
    cardBorder?: string
    dimColor?: string
    style?: CSSProperties
}

const DEFAULT_SLIDES: Slide[] = [
    {
        image: {
            src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/316d1761-fd79-4ca9-b8d4-f2bb20521a00/w=800",
        },
        title: "For Sitting\nMetal\nMinimal",
    },
    {
        image: {
            src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/aeaa0756-9647-4f6c-d900-204bd25e4a00/w=800",
        },
        title: "For Living\nConcrete\nForm",
    },
    {
        image: {
            src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/34ce1842-4b7a-4d52-0302-38582c341700/w=800",
        },
        title: "For Working\nSteel\nClean",
    },
]

// Fixed internals (no longer exposed as controls).
const PERSPECTIVE = 1600
const SCALE_STEP = 0.16
const MAX_VISIBLE = 2
// In a preserve-3d context paint order follows 3D position, not z-index, so the
// centre is pushed nearest the viewer and neighbours fall back behind it.
const DEPTH = 240

// Derive a CSS transition (duration + easing) from a Framer Transition value.
function cssTransition(t: any): { dur: number; ease: string } {
    const dur = t && typeof t.duration === "number" ? t.duration : 0.6
    let ease = "cubic-bezier(0.22, 1, 0.36, 1)"
    const e = t?.ease
    if (Array.isArray(e) && e.length === 4) {
        ease = `cubic-bezier(${e[0]}, ${e[1]}, ${e[2]}, ${e[3]})`
    } else if (typeof e === "string") {
        const map: Record<string, string> = {
            linear: "linear",
            easeIn: "ease-in",
            easeOut: "ease-out",
            easeInOut: "ease-in-out",
        }
        ease = map[e] || "ease"
    }
    return { dur, ease }
}

/**
 * Smooth 3D Slideshow
 *
 * A 3D coverflow: the active card sits upright in the spotlight while its
 * neighbours tilt back in perspective. Click any card to smoothly bring it to
 * centre. Recreated after Tanya Prokofieva's Framer original.
 *
 * @framerIntrinsicWidth 900
 * @framerIntrinsicHeight 560
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
function __OriginkitBase_Smooth3DSlideshow(props: Smooth3DSlideshowProps) {
    props = { ...COMPONENT_DEFAULTS, ...props }
    const {
        slides = DEFAULT_SLIDES,
        cardWidth = 557,
        cardHeight = 420,
        radius = 0,
        tilt = 7,
        sideTilt = 7,
        gap = 7,
        opacity = 65,
        transition,
        autoplay = false,
        autoplayDirection = "rightToLeft",
        showTitle = true,
        titleFont,
        titleColor = "#ffffff",
        titlePosition,
        activeIndex,
        onActiveChange,
        cardBackgroundColor = "#1a1a1a",
        cardBoxShadow,
        cardBorder,
        dimColor = "#000000",
        style,
    } = props

    const tp = titlePosition || {}
    const corner: TitleCorner = tp.position || "bottomLeft"
    const isTop = corner === "topLeft" || corner === "topRight"
    const isRight = corner === "topRight" || corner === "bottomRight"
    const padLeft = tp.paddingLeft ?? 22
    const padRight = tp.paddingRight ?? 22
    const padTop = tp.paddingTop ?? 24
    const padBottom = tp.paddingBottom ?? 24

    const isStatic = useIsStaticRenderer()
    const list = slides && slides.length ? slides : DEFAULT_SLIDES
    const n = list.length

    // Loop is always on.
    const loop = true
    const [active, setActive] = useState(
        typeof activeIndex === "number" ? Math.max(0, Math.min(n - 1, activeIndex)) : 0
    )
    const activeRef = useRef(active)
    useEffect(() => {
        activeRef.current = active
    }, [active])

    useEffect(() => {
        if (typeof activeIndex === "number") {
            setActive(Math.max(0, Math.min(n - 1, activeIndex)))
        }
    }, [activeIndex, n])

    // Keep active valid if the slide list changes.
    useEffect(() => {
        setActive((a) => Math.max(0, Math.min(n - 1, a)))
    }, [n])

    // Keep short input debounce so rapid clicks/keys glide smoothly mid-flight.
    const lockRef = useRef(false)
    const lock = useCallback(() => {
        lockRef.current = true
        window.setTimeout(() => {
            lockRef.current = false
        }, 120)
    }, [])

    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
    const [dragOffset, setDragOffset] = useState(0)
    const dragRef = useRef<{ active: boolean; startX: number; lastDx: number; moved: boolean; pointerId: number | null }>({
        active: false,
        startX: 0,
        lastDx: 0,
        moved: false,
        pointerId: null,
    })

    const step = useCallback(
        (dir: number) => {
            if (lockRef.current) return
            lock()
            const next = (((activeRef.current + dir) % n) + n) % n
            activeRef.current = next
            setActive(next)
            onActiveChange?.(next)
        },
        [n, lock, onActiveChange]
    )

    const handleCardClick = useCallback(
        (i: number) => {
            if (isStatic || autoplay || lockRef.current || dragRef.current.moved) return
            lock()
            const cur = activeRef.current
            const next = i === cur ? (cur + 1) % n : i
            activeRef.current = next
            setActive(next)
            onActiveChange?.(next)
        },
        [isStatic, autoplay, n, lock, onActiveChange]
    )

    const onPointerDown = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (isStatic || autoplay || e.button > 0) return
            dragRef.current = { active: true, startX: e.clientX, lastDx: 0, moved: false, pointerId: e.pointerId }
        },
        [isStatic, autoplay]
    )

    const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current.active) return
        const dx = e.clientX - dragRef.current.startX
        if (Math.abs(dx) <= 10) return
        if (!dragRef.current.moved) {
            dragRef.current.moved = true
            try {
                e.currentTarget.setPointerCapture(e.pointerId)
            } catch {
                // Ignore if pointer capture is unavailable
            }
        }
        const clamped = Math.max(-180, Math.min(180, dx * 0.72))
        dragRef.current.lastDx = clamped
        setDragOffset(clamped)
    }, [])

    const finishDrag = useCallback(() => {
        if (!dragRef.current.active) return
        const wasMoved = dragRef.current.moved
        const finalDx = dragRef.current.lastDx
        dragRef.current.active = false
        dragRef.current.lastDx = 0
        setDragOffset(0)
        if (finalDx <= -36) {
            step(1)
        } else if (finalDx >= 36) {
            step(-1)
        }
        if (wasMoved) {
            window.setTimeout(() => {
                dragRef.current.moved = false
            }, 80)
        }
    }, [step])

    // Autoplay — the transition's Delay drives the time each card holds.
    const delay =
        transition && typeof transition.delay === "number"
            ? transition.delay
            : 2.5
    useEffect(() => {
        if (isStatic || !autoplay || n < 2) return
        const ms = Math.max(0.3, delay) * 1000
        const dir = autoplayDirection === "leftToRight" ? -1 : 1
        const id = window.setInterval(() => step(dir), ms)
        return () => window.clearInterval(id)
    }, [isStatic, autoplay, autoplayDirection, delay, n, step])

    const onKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "ArrowRight") {
                e.preventDefault()
                step(1)
            } else if (e.key === "ArrowLeft") {
                e.preventDefault()
                step(-1)
            }
        },
        [step]
    )

    const { dur, ease } = cssTransition(transition)
    const isDragging = Math.abs(dragOffset) > 2
    const transitionCss = isDragging
        ? "none"
        : `transform ${dur}s ${ease}, opacity ${Math.min(dur, 0.5)}s ease, box-shadow ${dur}s ${ease}`

    // Rounded scale 0–20: boxy at 0, fully rounded (pill on the short axis) at 20.
    const effectiveRadius =
        (Math.max(0, Math.min(20, radius)) / 20) *
        (Math.min(cardWidth, cardHeight) / 2)
    // Inactive opacity: 100% = fully visible, 0% = hidden. Overlay is the inverse.
    const dim = 1 - Math.max(0, Math.min(100, opacity)) / 100

    const rootStyle: CSSProperties = {
        ...(style || {}),
        position: "relative",
        width: "100%",
        height: "100%",
        minWidth: 320,
        minHeight: 360,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        perspective: `${PERSPECTIVE}px`,
        overflow: "hidden",
        outline: "none",
        touchAction: "pan-y",
        cursor: isDragging ? "grabbing" : "grab",
        userSelect: "none",
    }

    return (
        <div
            style={rootStyle}
            tabIndex={0}
            role="group"
            aria-roledescription="carousel"
            onKeyDown={isStatic ? undefined : onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onPointerLeave={() => {
                setHoveredIndex(null)
                finishDrag()
            }}
        >
            <div
                style={{
                    position: "relative",
                    width: cardWidth,
                    height: cardHeight,
                    transformStyle: "preserve-3d",
                }}
            >
                {list.map((slide, i) => {
                    let rel = i - active
                    if (loop) {
                        if (rel > n / 2) rel -= n
                        if (rel < -n / 2) rel += n
                    }
                    const ax = Math.abs(rel)
                    const visible = ax <= MAX_VISIBLE
                    const isActive = rel === 0
                    const isHovered = hoveredIndex === i && !isActive && visible
                    const baseScale = isActive ? 1 : ax === 1 ? 0.82 : 0.66
                    const sc = isHovered ? baseScale + 0.04 : baseScale
                    // Gap 0–20 → spacing 0 (stacked) to ~600px (far apart).
                    const hoverPeek = isHovered ? (rel > 0 ? -16 : 16) : 0
                    const tx = rel * (gap * 30) + dragOffset + hoverPeek
                    const ty = isActive ? -5 : isHovered ? 2 : ax === 1 ? 10 : 20
                    const tz = isHovered ? -ax * DEPTH + 36 : -ax * DEPTH
                    const ry = -rel * tilt - dragOffset * 0.04
                    const rz = rel * sideTilt
                    const blurPx = isActive ? 0 : isHovered ? 0 : ax === 1 ? 1.2 : 2.6
                    const src = slide.image?.src || ""
                    const dynamicShadow = isActive
                        ? (cardBoxShadow || "0 30px 68px -22px rgba(15, 23, 42, 0.30), 0 10px 24px -10px rgba(37, 99, 235, 0.14)")
                        : "0 14px 32px -18px rgba(15, 23, 42, 0.20)"

                    const cardStyle: CSSProperties = {
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        zIndex: 20 - ax * 2 + (isHovered ? 1 : 0),
                        width: cardWidth,
                        height: cardHeight,
                        borderRadius: effectiveRadius,
                        overflow: "hidden",
                        transformOrigin: "center center",
                        transform: `translate(-50%, calc(-50% + ${ty}px)) translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`,
                        transition: transitionCss,
                        willChange: "transform, opacity",
                        opacity: visible ? 1 : 0,
                        cursor: isDragging ? "grabbing" : "pointer",
                        pointerEvents:
                            visible && !isStatic && !autoplay ? "auto" : "none",
                        backgroundColor: cardBackgroundColor,
                        boxShadow: dynamicShadow,
                        border: cardBorder,
                    }

                    return (
                        <div
                            key={i}
                            style={cardStyle}
                            onMouseEnter={isStatic ? undefined : () => setHoveredIndex(i)}
                            onMouseLeave={isStatic ? undefined : () => setHoveredIndex((h) => (h === i ? null : h))}
                            onClick={
                                isStatic ? undefined : () => handleCardClick(i)
                            }
                            aria-label={slide.title}
                            aria-hidden={!visible}
                        >
                            {src ? (
                                <img
                                    src={src}
                                    alt={slide.image?.alt || slide.title || ""}
                                    draggable={false}
                                    style={{
                                        position: "absolute",
                                        inset: 0,
                                        width: "100%",
                                        height: "100%",
                                        objectFit: "cover",
                                        display: "block",
                                        userSelect: "none",
                                        filter: blurPx > 0 ? `blur(${blurPx}px)` : "none",
                                        transition: isDragging ? "none" : `filter ${dur}s ${ease}`,
                                    }}
                                />
                            ) : null}

                            {showTitle && (
                                <>
                                    {/* Gradient for legibility (matches corner) */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            inset: 0,
                                            background: isTop
                                                ? "linear-gradient(0deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.7) 100%)"
                                                : "linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.7) 100%)",
                                            pointerEvents: "none",
                                        }}
                                    />

                                    {/* Title at chosen corner */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            left: padLeft,
                                            right: padRight,
                                            [isTop ? "top" : "bottom"]: isTop
                                                ? padTop
                                                : padBottom,
                                            textAlign: isRight
                                                ? "right"
                                                : "left",
                                            pointerEvents: "none",
                                        }}
                                    >
                                        <span
                                            style={{
                                                color: titleColor,
                                                fontSize: 28,
                                                fontWeight: 700,
                                                lineHeight: "1.1em",
                                                letterSpacing: "-0.02em",
                                                whiteSpace: "pre-line",
                                                textShadow:
                                                    "0 2px 10px rgba(0,0,0,0.4)",
                                                ...(titleFont || {}),
                                            }}
                                        >
                                            {slide.title}
                                        </span>
                                    </div>
                                </>
                            )}

                            {/* Dim overlay (darkens inactive cards entirely) */}
                            <div
                                style={{
                                    position: "absolute",
                                    inset: 0,
                                    background: dimColor,
                                    opacity: isActive ? 0 : dim,
                                    transition: `opacity ${dur}s ${ease}`,
                                    pointerEvents: "none",
                                }}
                            />
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

const COMPONENT_DEFAULTS = {
    slides: [
        {
            image: {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/7d4d2641-d6a8-4fef-e85c-b12ed100d500/w=800",
            },
            title: "James Walker",
        },
        {
            image: {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/933a7615-f4b6-4eae-8ed1-705fa0e24400/w=800",
            },
            title: "Olivia Carter",
        },
        {
            image: {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/859c75ea-953e-489e-be61-91a03a35d700/w=800",
            },
            title: "Amelia Foster",
        },
        {
            image: {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/31afae9c-5ba3-4ec3-2534-ed8198ed1100/w=800",
            },
            title: "Benjamin Harris",
        },
        {
            image: {
                src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/ed7b1c40-3332-43d8-a9eb-4615ef341b00/w=800",
            },
            title: "Lucas Martin",
        },
    ],
    cardWidth: 400,
    cardHeight: 400,
    radius: 3,
    tilt: 12,
    sideTilt: 8,
    gap: 8,
    opacity: 60,
    autoplay: false,
    autoplayDirection: "rightToLeft",
    transition: {
        type: "tween",
        duration: 0.6,
        delay: 2.5,
        ease: [0.22, 1, 0.36, 1],
    },
    showTitle: true,
    titleFont: {
        fontFamily: "Inter",
        variant: "Bold",
        fontSize: "28px",
        letterSpacing: "-0.02em",
        lineHeight: "1.1em",
    } as any,
    titleColor: "#ffffff",
    titlePosition: {
        position: "bottomLeft",
        paddingLeft: 22,
        paddingRight: 22,
        paddingTop: 24,
        paddingBottom: 24,
    },
}

const __originkitPresetProps = {
  "gap": 8,
  "tilt": 12,
  "radius": 3,
  "slides": [
    {
      "image": {
        "src": "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/7d4d2641-d6a8-4fef-e85c-b12ed100d500/w=800"
      },
      "title": "James Walker"
    },
    {
      "image": {
        "src": "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/933a7615-f4b6-4eae-8ed1-705fa0e24400/w=800"
      },
      "title": "Olivia Carter"
    },
    {
      "image": {
        "src": "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/859c75ea-953e-489e-be61-91a03a35d700/w=800"
      },
      "title": "Amelia Foster"
    },
    {
      "image": {
        "src": "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/31afae9c-5ba3-4ec3-2534-ed8198ed1100/w=800"
      },
      "title": "Benjamin Harris"
    },
    {
      "image": {
        "src": "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/ed7b1c40-3332-43d8-a9eb-4615ef341b00/w=800"
      },
      "title": "Lucas Martin"
    }
  ],
  "opacity": 60,
  "autoplay": false,
  "sideTilt": 8,
  "cardWidth": 400,
  "showTitle": false,
  "titleFont": {
    "variant": "Bold",
    "fontSize": "28px",
    "textAlign": "left",
    "fontFamily": "Inter",
    "fontWeight": 400,
    "lineHeight": "1.1em",
    "letterSpacing": "-0.02em"
  },
  "cardHeight": 400,
  "titleColor": "#ffffff",
  "transition": {
    "ease": [
      0.22,
      1,
      0.36,
      1
    ],
    "mass": 1,
    "type": "tween",
    "delay": 2.5,
    "damping": 60,
    "duration": 0.6,
    "stiffness": 800
  },
  "titlePosition": {
    "position": "bottomLeft",
    "paddingTop": 24,
    "paddingLeft": 22,
    "paddingRight": 22,
    "paddingBottom": 24
  },
  "autoplayDirection": "rightToLeft"
};

export default function Smooth3DSlideshow(props: Record<string, unknown>) {
  return <__OriginkitBase_Smooth3DSlideshow {...({ ...__originkitPresetProps, ...props } as unknown as import("react").ComponentProps<typeof __OriginkitBase_Smooth3DSlideshow>)} />;
}

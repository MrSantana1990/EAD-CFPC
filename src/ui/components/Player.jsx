"use client"

import { useEffect, useMemo, useRef, useState } from "react"

const YT_SCRIPT_URL = "https://www.youtube.com/iframe_api"

function extractYouTubeId(ref) {
  if (!ref) return ""
  if (/^[a-zA-Z0-9_-]{11}$/.test(ref)) return ref

  try {
    const url = new URL(ref)
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.replace("/", "")
    }
    const param = url.searchParams.get("v")
    return param || ""
  } catch {
    return ""
  }
}

function resolveDriveUrl(ref) {
  if (!ref) return ""
  let fileId = ref

  try {
    const url = new URL(ref)
    if (url.hostname.includes("drive.google.com")) {
      const match = url.pathname.match(/\/d\/([^/]+)/)
      if (match && match[1]) {
        fileId = match[1]
      } else if (url.searchParams.get("id")) {
        fileId = url.searchParams.get("id")
      }
    }
  } catch {
    // ignore invalid URLs
  }

  return `https://drive.google.com/uc?export=download&id=${fileId}`
}

export default function Player({ lesson, onComplete, onTick, initialSeconds = 0 }) {
  const tipo = lesson?.tipo?.toLowerCase() || "youtube"

  if (!lesson) {
    return <p className="text-sm text-gray-500">Selecione uma aula para iniciar.</p>
  }

  if (tipo === "youtube") {
    const videoId = extractYouTubeId(lesson.ref)
    if (!videoId) {
      return (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          Não foi possível identificar o link do YouTube. Verifique se a URL está correta.
        </div>
      )
    }

    return (
      <YouTubePlayer
        videoId={videoId}
        initialSeconds={initialSeconds}
        onTick={onTick}
        onComplete={onComplete}
      />
    )
  }

  const source = tipo === "drive" ? resolveDriveUrl(lesson.ref) : lesson.ref

  if (!source) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Link do vídeo não configurado. Edite a aula e informe o endereço correto.
      </div>
    )
  }

  return <Html5VideoPlayer src={source} initialSeconds={initialSeconds} onTick={onTick} onComplete={onComplete} />
}

function YouTubePlayer({ videoId, initialSeconds, onTick, onComplete }) {
  const containerRef = useRef(null)
  const playerRef = useRef(null)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0)
  const [ready, setReady] = useState(false)
  const intervalRef = useRef(null)

  useEffect(() => {
    const initial = Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0
    setCurrentTime(initial)
  }, [initialSeconds])

  useEffect(() => {
    if (!videoId) return

    const ensureScript = () => {
      if (window.YT && typeof window.YT.Player === "function") {
        createPlayer()
        return
      }

      const scriptTag = document.createElement("script")
      scriptTag.src = YT_SCRIPT_URL
      document.body.appendChild(scriptTag)
      window.onYouTubeIframeAPIReady = () => {
        createPlayer()
      }
    }

    const createPlayer = () => {
      if (!containerRef.current) return

      const initial = Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0

      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        height: "100%",
        width: "100%",
        playerVars: {
          autoplay: 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          start: Math.floor(initial),
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
        events: {
          onReady: (event) => {
            setReady(true)
            setDuration(event.target.getDuration() || 0)
            if (initial > 0) {
              try {
                event.target.seekTo(initial, true)
              } catch {
                // ignore seek errors
              }
            }
          },
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              clearInterval(intervalRef.current)
              intervalRef.current = window.setInterval(() => {
                const target = event.target
                if (!target || typeof target.getCurrentTime !== "function") return
                const time = target.getCurrentTime() || 0
                const dur = target.getDuration() || 0

                setCurrentTime(time)
                if (onTick) {
                  onTick({
                    elapsed: Math.floor(time),
                    duration: Math.floor(dur),
                  })
                }

                if (dur > 0 && time >= dur * 0.98) {
                  clearInterval(intervalRef.current)
                  if (onComplete) {
                    onComplete({
                      elapsed: Math.floor(dur),
                      duration: Math.floor(dur),
                    })
                  }
                }
              }, 2000)
            }

            if (event.data === window.YT.PlayerState.PAUSED || event.data === window.YT.PlayerState.BUFFERING) {
              clearInterval(intervalRef.current)
            }

            if (event.data === window.YT.PlayerState.ENDED) {
              clearInterval(intervalRef.current)
              const dur = event.target?.getDuration?.() || duration || 0
              if (onComplete) {
                onComplete({
                  elapsed: Math.floor(dur),
                  duration: Math.floor(dur),
                })
              }
            }
          },
        },
      })
    }

    ensureScript()

    return () => {
      clearInterval(intervalRef.current)
      if (playerRef.current && typeof playerRef.current.destroy === "function") {
        playerRef.current.destroy()
      }
    }
  }, [videoId])

  const progress = useMemo(() => {
    if (duration <= 0) return 0
    return Math.min(100, Math.max(0, (currentTime / duration) * 100))
  }, [currentTime, duration])

  return (
    <VideoContainer ready={ready} progress={progress} currentTime={currentTime} duration={duration}>
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
    </VideoContainer>
  )
}

function Html5VideoPlayer({ src, initialSeconds, onTick, onComplete }) {
  const videoRef = useRef(null)
  const [currentTime, setCurrentTime] = useState(Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const initial = Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0
    setCurrentTime(initial)
    const video = videoRef.current
    if (video && video.readyState >= 1) {
      try {
        video.currentTime = initial
      } catch {
        // ignore seek errors until metadata available
      }
    }
  }, [initialSeconds])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handleLoaded = () => {
      const initial = Number.isFinite(initialSeconds) ? Math.max(0, initialSeconds) : 0
      setDuration(video.duration || 0)
      if (initial > 0 && video.duration >= initial) {
        try {
          video.currentTime = initial
        } catch {
          // ignore
        }
      }
    }

    const handleTimeUpdate = () => {
      const time = Number.isFinite(video.currentTime) ? video.currentTime : 0
      const dur = Number.isFinite(video.duration) ? video.duration : 0
      setCurrentTime(time)
      if (onTick) {
        onTick({
          elapsed: Math.floor(time),
          duration: Math.floor(dur),
        })
      }
    }

    const handleEnded = () => {
      const dur = Number.isFinite(video.duration) ? Math.floor(video.duration) : Math.floor(video.currentTime || 0)
      if (onComplete) {
        onComplete({
          elapsed: dur,
          duration: dur,
        })
      }
    }

    video.addEventListener("loadedmetadata", handleLoaded)
    video.addEventListener("timeupdate", handleTimeUpdate)
    video.addEventListener("ended", handleEnded)

    return () => {
      video.removeEventListener("loadedmetadata", handleLoaded)
      video.removeEventListener("timeupdate", handleTimeUpdate)
      video.removeEventListener("ended", handleEnded)
    }
  }, [src, initialSeconds])

  const progress = useMemo(() => {
    if (duration <= 0) return 0
    return Math.min(100, Math.max(0, (currentTime / duration) * 100))
  }, [currentTime, duration])

  return (
    <VideoContainer ready progress={progress} currentTime={currentTime} duration={duration}>
      <video
        ref={videoRef}
        controls
        controlsList="nodownload"
        className="absolute inset-0 h-full w-full rounded-lg bg-black"
        src={src}
      />
    </VideoContainer>
  )
}

function VideoContainer({ children, progress, ready, currentTime, duration }) {
  return (
    <div className="space-y-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-200">
            Carregando player...
          </div>
        )}
        {children}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>Progresso da aula</span>
          <span className="font-semibold">{Math.round(progress)}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-gray-200">
          <div className="h-2.5 rounded-full bg-[#0e7490] transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{formatTimestamp(currentTime)}</span>
          <span>{formatTimestamp(duration)}</span>
        </div>
      </div>
    </div>
  )
}

function formatTimestamp(seconds) {
  const total = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  const minutes = Math.floor(total / 60)
  const secs = Math.floor(total % 60)
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

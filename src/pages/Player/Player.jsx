import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import './Player.css'
import {
  retryWithBackoff,
  formatVideoError,
  createFallbackSources,
} from '../../utils/videoUtils'
import MovieDetailsPanel from '../../components/MovieDetailsPanel/MovieDetailsPanel'
import SafeIframe from '../../components/SafeIframe/SafeIframe'
import { fetchMovieDetailBySlug } from '../../services/phimapi'
import { auth, saveWatchProgress } from '../../firebase'
import { useAuthState } from 'react-firebase-hooks/auth'

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2]

const formatClockTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${mins}:${String(secs).padStart(2, '0')}`
}

const Player = () => {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [user] = useAuthState(auth)

  const playerRootRef = useRef(null)
  const videoRef = useRef(null)
  const progressBarRef = useRef(null)
  const hideControlsTimerRef = useRef(null)
  const lastSavedRef = useRef(0)

  const [movieData, setMovieData] = useState(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [title, setTitle] = useState('')
  const [useHLS, setUseHLS] = useState(false)
  const [forceHLS, setForceHLS] = useState(false)
  const [episodes, setEpisodes] = useState([])
  const [currentEpisode, setCurrentEpisode] = useState(null)
  const [showMovieDetails, setShowMovieDetails] = useState(false)
  const [movieDetail, setMovieDetail] = useState(null)
  const [showEpisodesDrawer, setShowEpisodesDrawer] = useState(false)
  const [showSpeedMenu, setShowSpeedMenu] = useState(false)

  const [videoError, setVideoError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const [isRetrying, setIsRetrying] = useState(false)
  const [fallbackSources, setFallbackSources] = useState([])

  // Custom Netflix HLS player states
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [bufferedEnd, setBufferedEnd] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [hoverSeek, setHoverSeek] = useState({ visible: false, percent: 0, time: 0 })

  const hasEmbed = Boolean(location.state?.link_embed)
  const hasM3u8 = Boolean(location.state?.link_m3u8)
  const isHlsActive = (useHLS || forceHLS || !hasEmbed) && hasM3u8

  const progressKey = useMemo(() => {
    const movieSlug = location.state?.movieSlug
    const episodeSlug =
      location.state?.episodeSlug ||
      location.state?.title ||
      location.state?.link_m3u8 ||
      location.state?.link_embed
    if (!movieSlug || !episodeSlug) return null
    return `watchProgress:${movieSlug}:${episodeSlug}`
  }, [
    location.state?.movieSlug,
    location.state?.episodeSlug,
    location.state?.title,
    location.state?.link_m3u8,
    location.state?.link_embed,
  ])

  const options = useMemo(
    () => ({
      method: 'GET',
      headers: {
        accept: 'application/json',
        Authorization:
          'Bearer eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI0NGZjMzdlMTdkMTc3NmRkZGZmNjYyMDgyNTlmNzA3ZSIsIm5iZiI6MTc1NjMwMjg2Ny4xNjksInN1YiI6IjY4YWYwZTEzZjE4MWIwOGZlNjRlYmU0ZCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.adMYFbirP6rCF0jtSRvDdpiSC0PLaVEFuQyS0i0od4Q',
      },
    }),
    []
  )

  useEffect(() => {
    const fetchMovieData = async () => {
      try {
        if (!id) {
          setLoading(false)
          return
        }
        const response = await fetch(`https://api.themoviedb.org/3/movie/${id}?language=en-US`, options)
        const data = await response.json()
        setMovieData(data)
      } catch (error) {
        console.error('Error fetching movie data:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchMovieData()
  }, [id, options])

  useEffect(() => {
    if (location.state?.title) {
      setTitle(location.state.title)
    } else if (movieData?.title) {
      setTitle(movieData.title)
    }
  }, [location.state?.title, movieData?.title])

  // Split movie base title and current episode label for Netflix-style header
  const { movieTitleOnly, episodeTitleOnly } = useMemo(() => {
    const raw = title || 'Trình phát phim'
    const parts = raw.split(' - ')
    if (parts.length > 1) {
      return {
        movieTitleOnly: parts[0],
        episodeTitleOnly: parts.slice(1).join(' - '),
      }
    }
    return {
      movieTitleOnly: raw,
      episodeTitleOnly: currentEpisode?.name || currentEpisode?.title || '',
    }
  }, [title, currentEpisode])

  // Flatten episodes list from location.state
  useEffect(() => {
    if (location.state?.episodes) {
      const flattened = []
      location.state.episodes.forEach((server) => {
        if (server.server_data && Array.isArray(server.server_data)) {
          server.server_data.forEach((ep) => {
            flattened.push({
              ...ep,
              server_name: server.server_name,
            })
          })
        }
      })
      setEpisodes(flattened)

      const current = flattened.find(
        (ep) =>
          (ep.slug && ep.slug === location.state?.episodeSlug) ||
          (ep.name && ep.name === location.state?.episodeSlug) ||
          (ep.title && ep.title === location.state?.episodeSlug) ||
          (ep.link_m3u8 && ep.link_m3u8 === location.state?.link_m3u8) ||
          (ep.link_embed && ep.link_embed === location.state?.link_embed)
      )
      setCurrentEpisode(current || flattened[0] || null)
    }
  }, [
    location.state?.episodes,
    location.state?.episodeSlug,
    location.state?.link_m3u8,
    location.state?.link_embed,
  ])

  const currentEpisodeIndex = useMemo(() => {
    if (!currentEpisode || episodes.length === 0) return -1
    return episodes.findIndex(
      (ep) =>
        (ep.link_m3u8 && ep.link_m3u8 === currentEpisode.link_m3u8) ||
        (ep.link_embed && ep.link_embed === currentEpisode.link_embed) ||
        (ep.slug && ep.slug === currentEpisode.slug)
    )
  }, [currentEpisode, episodes])

  const nextEpisode = useMemo(() => {
    if (currentEpisodeIndex < 0 || currentEpisodeIndex + 1 >= episodes.length) return null
    return episodes[currentEpisodeIndex + 1]
  }, [currentEpisodeIndex, episodes])

  useEffect(() => {
    const fallbacks = createFallbackSources({
      link_m3u8: location.state?.link_m3u8,
      link_embed: location.state?.link_embed,
    })
    setFallbackSources(fallbacks)
  }, [location.state?.link_m3u8, location.state?.link_embed])

  // Auto-enable HLS if only m3u8 exists
  useEffect(() => {
    if (!hasEmbed && hasM3u8) {
      setUseHLS(true)
    }
  }, [hasEmbed, hasM3u8])

  // Auto-hide controls after 3s of inactivity while playing HLS
  const revealControls = useCallback(() => {
    setControlsVisible(true)
    if (hideControlsTimerRef.current) {
      clearTimeout(hideControlsTimerRef.current)
    }
    if (isHlsActive && isPlaying && !showEpisodesDrawer && !showSpeedMenu) {
      hideControlsTimerRef.current = setTimeout(() => {
        setControlsVisible(false)
      }, 3000)
    }
  }, [isHlsActive, isPlaying, showEpisodesDrawer, showSpeedMenu])

  useEffect(() => {
    revealControls()
    return () => {
      if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current)
    }
  }, [revealControls])

  const retryVideoLoad = async () => {
    if (retryCount >= 3) {
      setVideoError('Không thể tải video sau nhiều lần thử. Vui lòng thử lại sau.')
      return
    }
    setIsRetrying(true)
    setRetryCount((prev) => prev + 1)
    setVideoError(null)

    try {
      const nextSource = fallbackSources[retryCount]
      if (nextSource) {
        setUseHLS(nextSource.type === 'm3u8')
      } else {
        await retryWithBackoff(async () => {
          const videoEl = videoRef.current
          if (videoEl) {
            videoEl.src = ''
            videoEl.load()
          }
        }, 1, 2000)
      }
    } catch (error) {
      console.error('Retry failed:', error)
      setVideoError(formatVideoError(error))
    } finally {
      setIsRetrying(false)
    }
  }

  // Initialize HLS playback when HLS mode is active
  useEffect(() => {
    const m3u8 = location.state?.link_m3u8
    const videoEl = videoRef.current
    if (!isHlsActive || !m3u8 || !videoEl) return

    setVideoError(null)
    setIsBuffering(true)

    let hlsInstance = null
    let cleanupVideoListeners = null
    let injectedScript = null

    const attachVideoEvents = () => {
      const onPlay = () => setIsPlaying(true)
      const onPause = () => setIsPlaying(false)
      const onWaiting = () => setIsBuffering(true)
      const onCanPlay = () => setIsBuffering(false)
      const onTimeUpdate = () => {
        setCurrentTime(videoEl.currentTime || 0)
        if (videoEl.buffered.length > 0) {
          setBufferedEnd(videoEl.buffered.end(videoEl.buffered.length - 1))
        }
      }
      const onLoadedMeta = () => {
        setDuration(videoEl.duration || 0)
        setIsBuffering(false)
      }
      const onVolumeChange = () => {
        setVolume(videoEl.volume)
        setIsMuted(videoEl.muted || videoEl.volume === 0)
      }
      const onVideoError = (e) => {
        console.error('Video element error:', e)
        setIsBuffering(false)
        setVideoError(formatVideoError(e))
      }

      videoEl.addEventListener('play', onPlay)
      videoEl.addEventListener('pause', onPause)
      videoEl.addEventListener('waiting', onWaiting)
      videoEl.addEventListener('canplay', onCanPlay)
      videoEl.addEventListener('timeupdate', onTimeUpdate)
      videoEl.addEventListener('loadedmetadata', onLoadedMeta)
      videoEl.addEventListener('volumechange', onVolumeChange)
      videoEl.addEventListener('error', onVideoError)

      return () => {
        videoEl.removeEventListener('play', onPlay)
        videoEl.removeEventListener('pause', onPause)
        videoEl.removeEventListener('waiting', onWaiting)
        videoEl.removeEventListener('canplay', onCanPlay)
        videoEl.removeEventListener('timeupdate', onTimeUpdate)
        videoEl.removeEventListener('loadedmetadata', onLoadedMeta)
        videoEl.removeEventListener('volumechange', onVolumeChange)
        videoEl.removeEventListener('error', onVideoError)
      }
    }

    cleanupVideoListeners = attachVideoEvents()

    const setupHls = () => {
      const HlsCtor = window.Hls
      if (HlsCtor && HlsCtor.isSupported()) {
        hlsInstance = new HlsCtor({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 90,
        })
        hlsInstance.loadSource(m3u8)
        hlsInstance.attachMedia(videoEl)

        hlsInstance.on(HlsCtor.Events.ERROR, (_event, data) => {
          if (data?.fatal) {
            switch (data.type) {
              case HlsCtor.ErrorTypes.NETWORK_ERROR:
                hlsInstance.startLoad()
                break
              case HlsCtor.ErrorTypes.MEDIA_ERROR:
                hlsInstance.recoverMediaError()
                break
              default:
                setIsBuffering(false)
                setVideoError('Lỗi phát video. Vui lòng thử lại.')
                break
            }
          }
        })
      } else {
        videoEl.src = m3u8
      }
    }

    if (window.Hls) {
      setupHls()
    } else {
      injectedScript = document.createElement('script')
      injectedScript.src = 'https://cdn.jsdelivr.net/npm/hls.js@latest'
      injectedScript.async = true
      injectedScript.onload = setupHls
      injectedScript.onerror = () => {
        setIsBuffering(false)
        setVideoError('Không thể tải thư viện phát video. Vui lòng kiểm tra kết nối mạng.')
      }
      document.body.appendChild(injectedScript)
    }

    return () => {
      if (cleanupVideoListeners) cleanupVideoListeners()
      if (hlsInstance) hlsInstance.destroy()
      if (injectedScript && injectedScript.parentNode) {
        injectedScript.parentNode.removeChild(injectedScript)
      }
    }
  }, [isHlsActive, location.state?.link_m3u8, retryCount])

  // Restore saved progress when metadata is ready (m3u8 only)
  useEffect(() => {
    const videoEl = videoRef.current
    if (!videoEl || !isHlsActive || !progressKey) return

    const onLoadedMetadata = () => {
      try {
        const raw = localStorage.getItem(progressKey)
        if (!raw) return
        const saved = JSON.parse(raw)
        if (
          typeof saved?.currentTime === 'number' &&
          saved.currentTime > 0 &&
          saved.currentTime < videoEl.duration
        ) {
          videoEl.currentTime = saved.currentTime
        }
      } catch (error) {
        console.warn('Progress restore failed:', error)
      }
    }

    videoEl.addEventListener('loadedmetadata', onLoadedMetadata)
    return () => {
      videoEl.removeEventListener('loadedmetadata', onLoadedMetadata)
    }
  }, [progressKey, isHlsActive])

  // Persist watch progress to Firestore periodically and on unload
  useEffect(() => {
    const videoEl = videoRef.current
    if (!progressKey) return

    if (!isHlsActive && location.state?.link_embed && user) {
      const movieSlug = location.state?.movieSlug
      const episodeSlug = location.state?.episodeSlug
      if (movieSlug && episodeSlug) {
        saveWatchProgress(user.uid, movieSlug, episodeSlug, {
          currentTime: 0,
          duration: 0,
          title: title || 'Phim chưa rõ tên',
          hasEmbed: true,
        })
      }
      return
    }

    if (!videoEl || !isHlsActive) return

    const saveNow = () => {
      if (!user) return
      const movieSlug = location.state?.movieSlug
      const episodeSlug = location.state?.episodeSlug
      if (!movieSlug || !episodeSlug) return
      try {
        saveWatchProgress(user.uid, movieSlug, episodeSlug, {
          currentTime: Math.floor(videoEl.currentTime || 0),
          duration: Math.floor(videoEl.duration || 0),
          title: title || 'Phim chưa rõ tên',
        })
      } catch (e) {
        console.error('❌ Error saving progress:', e)
      }
    }

    const onTimeUpdate = () => {
      const now = Date.now()
      if (now - lastSavedRef.current > 5000) {
        lastSavedRef.current = now
        saveNow()
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow()
    }

    window.addEventListener('beforeunload', saveNow)
    document.addEventListener('visibilitychange', onVisibility)
    videoEl.addEventListener('timeupdate', onTimeUpdate)

    return () => {
      window.removeEventListener('beforeunload', saveNow)
      document.removeEventListener('visibilitychange', onVisibility)
      videoEl.removeEventListener('timeupdate', onTimeUpdate)
      saveNow()
    }
  }, [
    progressKey,
    isHlsActive,
    location.state?.episodeSlug,
    location.state?.link_embed,
    location.state?.movieSlug,
    title,
    user,
  ])

  // Sync fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  // Custom player actions
  const togglePlay = useCallback(() => {
    const videoEl = videoRef.current
    if (!videoEl) return
    if (videoEl.paused) {
      videoEl.play().catch(() => {})
    } else {
      videoEl.pause()
    }
    revealControls()
  }, [revealControls])

  const seekBy = useCallback(
    (delta) => {
      const videoEl = videoRef.current
      if (!videoEl) return
      const max = videoEl.duration || 0
      videoEl.currentTime = Math.min(max, Math.max(0, (videoEl.currentTime || 0) + delta))
      revealControls()
    },
    [revealControls]
  )

  const toggleMute = useCallback(() => {
    const videoEl = videoRef.current
    if (!videoEl) return
    videoEl.muted = !videoEl.muted
    revealControls()
  }, [revealControls])

  const handleVolumeChange = (e) => {
    const nextVol = parseFloat(e.target.value)
    const videoEl = videoRef.current
    if (!videoEl) return
    videoEl.volume = nextVol
    videoEl.muted = nextVol === 0
    revealControls()
  }

  const handleSpeedSelect = (speed) => {
    const videoEl = videoRef.current
    if (videoEl) {
      videoEl.playbackRate = speed
    }
    setPlaybackRate(speed)
    setShowSpeedMenu(false)
    revealControls()
  }

  const toggleFullscreen = useCallback(() => {
    const root = playerRootRef.current
    if (!root) return
    if (!document.fullscreenElement) {
      root.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
    revealControls()
  }, [revealControls])

  const handleProgressClick = (e) => {
    const bar = progressBarRef.current
    const videoEl = videoRef.current
    if (!bar || !videoEl || !duration) return
    const rect = bar.getBoundingClientRect()
    const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    videoEl.currentTime = pct * duration
    revealControls()
  }

  const handleProgressHover = (e) => {
    const bar = progressBarRef.current
    if (!bar || !duration) return
    const rect = bar.getBoundingClientRect()
    const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    setHoverSeek({ visible: true, percent: pct * 100, time: pct * duration })
  }

  // Keyboard shortcuts (Netflix standard)
  useEffect(() => {
    if (!isHlsActive) return
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault()
          togglePlay()
          break
        case 'arrowleft':
        case 'j':
          e.preventDefault()
          seekBy(-10)
          break
        case 'arrowright':
        case 'l':
          e.preventDefault()
          seekBy(10)
          break
        case 'm':
          e.preventDefault()
          toggleMute()
          break
        case 'f':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'escape':
          setShowEpisodesDrawer(false)
          setShowSpeedMenu(false)
          break
        default:
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isHlsActive, togglePlay, seekBy, toggleMute, toggleFullscreen])

  const handleBack = () => {
    if (location.state?.returnPath) {
      navigate(location.state.returnPath)
    } else {
      navigate(-1)
    }
  }

  const openMovieDetails = useCallback(async () => {
    if (location.state?.movieSlug) {
      try {
        setLoading(true)
        const detail = await fetchMovieDetailBySlug(location.state.movieSlug)
        setMovieDetail(detail)
        setShowMovieDetails(true)
      } catch (error) {
        console.error('Error fetching movie details:', error)
      } finally {
        setLoading(false)
      }
    } else {
      navigate('/')
    }
  }, [location.state?.movieSlug, navigate])

  const handleEpisodeChange = (episode) => {
    if (!episode || (!episode.link_m3u8 && !episode.link_embed)) return
    setCurrentEpisode(episode)
    setShowEpisodesDrawer(false)
    const baseTitle = movieTitleOnly || title
    const epLabel = episode.title || episode.name || episode.slug
    navigate('/watch', {
      state: {
        ...location.state,
        link_m3u8: episode.link_m3u8,
        link_embed: episode.link_embed,
        episodeSlug: episode.slug || episode.title || episode.name,
        title: `${baseTitle} - ${epLabel}`,
        episodes: location.state?.episodes,
      },
      replace: true,
    })
  }

  const toggleSource = () => {
    if (hasM3u8 && hasEmbed) {
      setForceHLS((prev) => !prev)
      setUseHLS((prev) => !prev)
    }
  }

  if (loading) {
    return (
      <div className='player-loading'>
        <div className='loading-spinner'></div>
        <p>Đang tải trình phát...</p>
      </div>
    )
  }

  const watchedPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const bufferedPercent = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0

  return (
    <div
      ref={playerRootRef}
      className={`nf-player ${isHlsActive && !controlsVisible ? 'nf-player-idle' : ''}`}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
    >
      {/* Top Bar — Netflix clean Back Arrow + Title + Quick Actions */}
      <header className={`nf-player-top ${isHlsActive && !controlsVisible ? 'hide' : 'show'}`}>
        <div className='nf-player-top-left'>
          <button
            type='button'
            className='nf-icon-btn nf-back-btn'
            onClick={handleBack}
            aria-label='Quay lại'
            title='Quay lại'
          >
            <svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2'>
              <path d='M19 12H5' />
              <path d='m12 19-7-7 7-7' />
            </svg>
          </button>

          {!isHlsActive && (
            <div className='nf-top-title-group'>
              <span className='nf-top-title'>{movieTitleOnly}</span>
              {episodeTitleOnly && <span className='nf-top-ep'>{episodeTitleOnly}</span>}
            </div>
          )}
        </div>

        <div className='nf-player-top-right'>
          {nextEpisode && (
            <button
              type='button'
              className='nf-pill-btn'
              onClick={() => handleEpisodeChange(nextEpisode)}
              title={`Chuyển sang ${nextEpisode.name || nextEpisode.slug}`}
            >
              <svg width='16' height='16' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
                <path d='M5 4l10 8-10 8V4zm12 0h2v16h-2V4z' />
              </svg>
              <span>Tập tiếp theo</span>
            </button>
          )}

          {episodes.length > 0 && (
            <button
              type='button'
              className={`nf-pill-btn ${showEpisodesDrawer ? 'active' : ''}`}
              onClick={() => {
                setShowEpisodesDrawer((prev) => !prev)
                setShowSpeedMenu(false)
              }}
            >
              <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
                <rect x='3' y='5' width='18' height='14' rx='2' />
                <path d='M8 2v3M16 2v3M3 10h18' />
              </svg>
              <span>Danh sách tập ({episodes.length})</span>
            </button>
          )}

          <button type='button' className='nf-pill-btn' onClick={openMovieDetails}>
            <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
              <circle cx='12' cy='12' r='10' />
              <line x1='12' y1='16' x2='12' y2='12' />
              <line x1='12' y1='8' x2='12.01' y2='8' />
            </svg>
            <span>Chi tiết</span>
          </button>

          {hasM3u8 && hasEmbed && (
            <button
              type='button'
              className={`nf-pill-btn ${isHlsActive ? 'active' : ''}`}
              onClick={toggleSource}
              title='Đổi nguồn phát giữa trình phát Netflix HLS và nguồn nhúng'
            >
              <span>{isHlsActive ? 'Nguồn nhúng' : 'Trình phát HLS'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Video Stage */}
      <div className='video-container'>
        {videoError ? (
          <div className='video-error-container'>
            <div className='video-error'>
              <h3>Không thể phát video</h3>
              <p>{videoError}</p>
              <div className='error-actions'>
                <button
                  type='button'
                  onClick={retryVideoLoad}
                  disabled={isRetrying || retryCount >= 3}
                  className='retry-button'
                >
                  {isRetrying ? 'Đang thử lại...' : `Thử lại (${retryCount}/3)`}
                </button>
                <button type='button' onClick={handleBack} className='back-button'>
                  Quay lại
                </button>
              </div>
              {retryCount >= 3 && (
                <div className='error-suggestions'>
                  <p>Gợi ý khắc phục:</p>
                  <ul>
                    <li>Kiểm tra kết nối mạng hoặc đổi sang nguồn phát khác</li>
                    <li>Thử chọn tập khác trong danh sách tập</li>
                    <li>Làm mới lại trang</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : isHlsActive ? (
          <>
            <video
              ref={videoRef}
              className='hls-video'
              autoPlay
              playsInline
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
            />

            {isBuffering && (
              <div className='nf-buffering-overlay' aria-hidden='true'>
                <div className='loading-spinner'></div>
              </div>
            )}

            {/* Netflix Bottom HUD for HLS */}
            <div className={`nf-player-bottom ${controlsVisible ? 'show' : 'hide'}`}>
              {/* Red Scrubber Row */}
              <div className='nf-scrubber-row'>
                <div
                  ref={progressBarRef}
                  className='nf-scrubber'
                  onClick={handleProgressClick}
                  onMouseMove={handleProgressHover}
                  onMouseLeave={() => setHoverSeek((prev) => ({ ...prev, visible: false }))}
                  role='slider'
                  aria-label='Thanh tiến trình video'
                  aria-valuemin={0}
                  aria-valuemax={Math.floor(duration)}
                  aria-valuenow={Math.floor(currentTime)}
                >
                  <div className='nf-scrubber-track'>
                    <div className='nf-scrubber-buffered' style={{ width: `${bufferedPercent}%` }} />
                    <div className='nf-scrubber-filled' style={{ width: `${watchedPercent}%` }}>
                      <span className='nf-scrubber-thumb' />
                    </div>
                  </div>
                  {hoverSeek.visible && duration > 0 && (
                    <div className='nf-scrubber-tooltip' style={{ left: `${hoverSeek.percent}%` }}>
                      {formatClockTime(hoverSeek.time)}
                    </div>
                  )}
                </div>

                <span className='nf-time-remaining'>
                  {formatClockTime(currentTime)} / {formatClockTime(duration)}
                </span>
              </div>

              {/* Bottom Control Buttons */}
              <div className='nf-controls-row'>
                <div className='nf-controls-left'>
                  <button
                    type='button'
                    className='nf-icon-btn'
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                    title={isPlaying ? 'Tạm dừng (Phím cách)' : 'Phát (Phím cách)'}
                  >
                    {isPlaying ? (
                      <svg width='28' height='28' viewBox='0 0 24 24' fill='currentColor'>
                        <rect x='6' y='4' width='4.5' height='16' rx='1' />
                        <rect x='13.5' y='4' width='4.5' height='16' rx='1' />
                      </svg>
                    ) : (
                      <svg width='28' height='28' viewBox='0 0 24 24' fill='currentColor'>
                        <path d='M6 4l15 8-15 8V4z' />
                      </svg>
                    )}
                  </button>

                  <button
                    type='button'
                    className='nf-icon-btn nf-skip-btn'
                    onClick={() => seekBy(-10)}
                    aria-label='Tua lại 10 giây'
                    title='Tua lại 10 giây'
                  >
                    <svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'>
                      <path d='M3 12a9 9 0 1 0 3-6.7L3 8' />
                      <path d='M3 3v5h5' />
                    </svg>
                    <span>10</span>
                  </button>

                  <button
                    type='button'
                    className='nf-icon-btn nf-skip-btn'
                    onClick={() => seekBy(10)}
                    aria-label='Tua tới 10 giây'
                    title='Tua tới 10 giây'
                  >
                    <svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'>
                      <path d='M21 12a9 9 0 1 1-3-6.7L21 8' />
                      <path d='M21 3v5h-5' />
                    </svg>
                    <span>10</span>
                  </button>

                  <div className='nf-volume-group'>
                    <button
                      type='button'
                      className='nf-icon-btn'
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                      title={isMuted ? 'Bật tiếng (M)' : 'Tắt tiếng (M)'}
                    >
                      {isMuted || volume === 0 ? (
                        <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                          <polygon points='11 5 6 9 2 9 2 15 6 15 11 19 11 5' />
                          <line x1='23' y1='9' x2='17' y2='15' />
                          <line x1='17' y1='9' x2='23' y2='15' />
                        </svg>
                      ) : (
                        <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                          <polygon points='11 5 6 9 2 9 2 15 6 15 11 19 11 5' />
                          <path d='M15.54 8.46a5 5 0 0 1 0 7.07' />
                          <path d='M19.07 4.93a10 10 0 0 1 0 14.14' />
                        </svg>
                      )}
                    </button>
                    <input
                      type='range'
                      min='0'
                      max='1'
                      step='0.05'
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label='Âm lượng'
                      className='nf-volume-slider'
                    />
                  </div>
                </div>

                <div className='nf-controls-center'>
                  <span className='nf-center-movie'>{movieTitleOnly}</span>
                  {episodeTitleOnly && <span className='nf-center-ep'>{episodeTitleOnly}</span>}
                </div>

                <div className='nf-controls-right'>
                  <div className='nf-speed-wrapper'>
                    <button
                      type='button'
                      className='nf-speed-btn'
                      onClick={() => {
                        setShowSpeedMenu((prev) => !prev)
                        setShowEpisodesDrawer(false)
                      }}
                      title='Tốc độ phát'
                    >
                      {playbackRate}x
                    </button>
                    {showSpeedMenu && (
                      <div className='nf-speed-menu'>
                        <div className='nf-speed-menu-title'>Tốc độ phát</div>
                        {PLAYBACK_SPEEDS.map((spd) => (
                          <button
                            key={spd}
                            type='button'
                            className={`nf-speed-option ${playbackRate === spd ? 'active' : ''}`}
                            onClick={() => handleSpeedSelect(spd)}
                          >
                            <span>{spd === 1 ? 'Bình thường (1x)' : `${spd}x`}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {nextEpisode && (
                    <button
                      type='button'
                      className='nf-icon-btn'
                      onClick={() => handleEpisodeChange(nextEpisode)}
                      aria-label='Tập tiếp theo'
                      title={`Tập tiếp theo: ${nextEpisode.name || nextEpisode.slug}`}
                    >
                      <svg width='24' height='24' viewBox='0 0 24 24' fill='currentColor'>
                        <path d='M5 4l10 8-10 8V4zm12 0h2v16h-2V4z' />
                      </svg>
                    </button>
                  )}

                  <button
                    type='button'
                    className='nf-icon-btn'
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                    title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
                  >
                    {isFullscreen ? (
                      <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                        <path d='M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3' />
                      </svg>
                    ) : (
                      <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                        <path d='M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3' />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : hasEmbed ? (
          <SafeIframe
            src={location.state?.link_embed}
            title={title || 'Trình phát phim'}
            onError={() => {
              console.warn('Embed iframe failed, falling back to HLS if available')
              if (hasM3u8) {
                setUseHLS(true)
              } else {
                setVideoError('Không thể tải nguồn phát này. Vui lòng thử lại.')
              }
            }}
            fallback={
              <div className='nf-empty-player'>
                Không thể tải nguồn phát. {hasM3u8 ? 'Đang chuyển sang trình phát HLS...' : 'Vui lòng thử lại.'}
              </div>
            }
          />
        ) : (
          <div className='nf-empty-player'>
            Không có nguồn phát hợp lệ. Vui lòng quay lại và chọn tập khác.
          </div>
        )}
      </div>

      {/* Inline Netflix Episode Drawer */}
      {showEpisodesDrawer && episodes.length > 0 && (
        <aside className='nf-episodes-drawer' aria-label='Danh sách tập'>
          <div className='nf-episodes-drawer-header'>
            <div>
              <h3>Danh sách tập</h3>
              <p>{movieTitleOnly}</p>
            </div>
            <button
              type='button'
              className='nf-drawer-close'
              onClick={() => setShowEpisodesDrawer(false)}
              aria-label='Đóng danh sách tập'
            >
              <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='M18 6 6 18M6 6l12 12' />
              </svg>
            </button>
          </div>
          <div className='nf-episodes-list'>
            {episodes.map((ep, idx) => {
              const isCurrent = idx === currentEpisodeIndex
              const label = ep.title || ep.name || ep.slug || `Tập ${idx + 1}`
              return (
                <button
                  key={`${ep.slug || idx}-${idx}`}
                  type='button'
                  className={`nf-episode-item ${isCurrent ? 'active' : ''}`}
                  onClick={() => handleEpisodeChange(ep)}
                >
                  <span className='nf-episode-num'>{idx + 1}</span>
                  <div className='nf-episode-meta'>
                    <span className='nf-episode-name'>{label}</span>
                    {ep.server_name && <span className='nf-episode-srv'>{ep.server_name}</span>}
                  </div>
                  {isCurrent && <span className='nf-episode-playing'>Đang phát</span>}
                </button>
              )
            })}
          </div>
        </aside>
      )}

      {/* Movie Details Panel */}
      {showMovieDetails && movieDetail && (
        <MovieDetailsPanel
          open={showMovieDetails}
          onClose={() => setShowMovieDetails(false)}
          movie={{
            slug: location.state?.movieSlug,
            name: movieDetail?.movie?.name,
            origin_name: movieDetail?.movie?.origin_name,
            poster_url: movieDetail?.movie?.poster_url,
            thumb_url: movieDetail?.movie?.thumb_url,
          }}
          detail={movieDetail}
        />
      )}
    </div>
  )
}

export default Player

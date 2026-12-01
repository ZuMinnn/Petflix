import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './HeroBanner.css'
import heroBannerImg from '../../assets/solo_leveling_banner.jpg'
import heroLogoImg from '../../assets/solo_leveling_logo.png'
import TitleCards from '../TitleCards/TitleCards'
import MovieDetailsPanel from '../MovieDetailsPanel/MovieDetailsPanel'
import { fetchMovieDetailBySlug } from '../../services/phimapi'
import { toast } from 'react-toastify'

const FEATURED_ANIME = {
  slug: 'thang-cap-mot-minh',
  name: 'Thăng Cấp Một Mình',
  origin_name: 'Solo Leveling',
  year: 2024,
  quality: 'FHD',
  lang: 'Vietsub',
  episode_current: '12/12 Tập',
  ageRating: '16+',
  description:
    'Thợ săn hạng E yếu nhất thế giới Sung Jinwoo bất ngờ nhận được hệ thống bí ẩn cho phép anh thăng cấp vô hạn sau khi sống sót qua một hầm ngục tử thần.',
  _backdrop: heroBannerImg,
}

const HeroBanner = () => {
  const navigate = useNavigate()
  const [isPaused, setIsPaused] = useState(false)
  const [isOpeningPlay, setIsOpeningPlay] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailData, setDetailData] = useState(null)
  const titleCardsRef = useRef(null)

  const loadFeaturedDetail = async () => {
    if (detailData) return detailData
    const data = await fetchMovieDetailBySlug(FEATURED_ANIME.slug)
    setDetailData(data)
    return data
  }

  const handlePlay = async () => {
    if (isOpeningPlay) return
    try {
      setIsOpeningPlay(true)
      const data = await loadFeaturedDetail()
      const episodes = data?.episodes || []
      let firstPlayable = null
      for (const srv of episodes) {
        const found = (srv?.server_data || []).find((ep) => ep?.link_embed || ep?.link_m3u8)
        if (found) {
          firstPlayable = found
          break
        }
      }

      if (!firstPlayable) {
        toast.error('Hiện chưa tìm thấy nguồn phát cho phim này.')
        return
      }

      navigate('/watch', {
        state: {
          title: `${FEATURED_ANIME.name} - ${firstPlayable?.name || firstPlayable?.slug || 'Tập 1'}`,
          link_embed: firstPlayable.link_embed,
          link_m3u8: firstPlayable.link_m3u8,
          movieSlug: FEATURED_ANIME.slug,
          episodeSlug: firstPlayable.slug || firstPlayable.name,
          episodes,
          returnPath: '/',
        },
      })
    } catch (error) {
      console.error('Failed to start featured playback:', error)
      toast.error('Không thể tải nguồn phát lúc này. Vui lòng thử lại.')
    } finally {
      setIsOpeningPlay(false)
    }
  }

  const handleMoreInfo = async () => {
    setDetailOpen(true)
    try {
      await loadFeaturedDetail()
    } catch (error) {
      console.error('Failed to load featured details:', error)
    }
  }

  // Auto scroll for embedded TitleCards row
  useEffect(() => {
    let animationId
    let resetTimeout
    let lastTime = 0
    const scrollSpeed = 0.5

    const autoScroll = (currentTime) => {
      if (currentTime - lastTime >= 16) {
        if (!isPaused) {
          const container = document.querySelector('.hero-title-cards .card-list')
          if (container) {
            const { scrollLeft, scrollWidth, clientWidth } = container
            if (scrollWidth > clientWidth) {
              if (scrollLeft >= scrollWidth - clientWidth - 10) {
                if (!resetTimeout) {
                  resetTimeout = setTimeout(() => {
                    if (container) {
                      container.scrollTo({ left: 0, behavior: 'smooth' })
                    }
                    resetTimeout = null
                  }, 2000)
                }
              } else {
                container.scrollLeft += scrollSpeed
              }
            }
          }
        }
        lastTime = currentTime
      }

      if (!isPaused) {
        animationId = requestAnimationFrame(autoScroll)
      }
    }

    if (!isPaused) {
      animationId = requestAnimationFrame(autoScroll)
    }

    return () => {
      if (animationId) cancelAnimationFrame(animationId)
      if (resetTimeout) clearTimeout(resetTimeout)
    }
  }, [isPaused])

  return (
    <>
      <section className='hero-banner' aria-label={`Phim nổi bật: ${FEATURED_ANIME.name}`}>
        <div className='hero-media'>
          <img
            src={heroBannerImg}
            alt={`${FEATURED_ANIME.name} (${FEATURED_ANIME.origin_name})`}
            className='hero-image'
            fetchPriority='high'
          />
          <div className='hero-scrim-horizontal' aria-hidden='true' />
          <div className='hero-scrim-vertical' aria-hidden='true' />
        </div>

        {/* Netflix right-edge maturity rating bar */}
        <div className='hero-maturity-badge' aria-label={`Giới hạn độ tuổi ${FEATURED_ANIME.ageRating}`}>
          <span>{FEATURED_ANIME.ageRating}</span>
        </div>

        <div className='hero-content'>
          <div className='hero-caption'>
            <div className='hero-series-mark'>
              <svg width='16' height='24' viewBox='0 0 16 24' fill='none' aria-hidden='true'>
                <path d='M0 0h4.4v24H0V0z' fill='#b20710' />
                <path
                  d='M0 0h8.8c3.9 0 6.7 2.6 6.7 6.8 0 4.2-2.8 6.8-6.7 6.8H4.4V9.4h4.1c1.6 0 2.7-1.1 2.7-2.6 0-1.6-1.1-2.6-2.7-2.6H0V0z'
                  fill='#e50914'
                />
              </svg>
              <span>LOẠT PHIM ANIME</span>
            </div>

            <img
              src={heroLogoImg}
              alt={FEATURED_ANIME.name}
              className='caption-img'
            />

            <p className='hero-synopsis'>{FEATURED_ANIME.description}</p>

            <div className='hero-btns'>
              <button
                type='button'
                className='btn btn-play'
                onClick={handlePlay}
                disabled={isOpeningPlay}
              >
                <svg width='20' height='20' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
                  <path d='M6 4l15 8-15 8V4z' />
                </svg>
                <span>{isOpeningPlay ? 'Đang tải...' : 'Phát'}</span>
              </button>

              <button
                type='button'
                className='btn dark-btn'
                onClick={handleMoreInfo}
              >
                <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
                  <circle cx='12' cy='12' r='10' />
                  <line x1='12' y1='16' x2='12' y2='12' />
                  <line x1='12' y1='8' x2='12.01' y2='8' />
                </svg>
                <span>Thông tin khác</span>
              </button>
            </div>
          </div>

          <div
            className='hero-title-cards'
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            ref={titleCardsRef}
          >
            <TitleCards title='Phổ biến trên Petflix' />
          </div>
        </div>
      </section>

      <MovieDetailsPanel
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        movie={FEATURED_ANIME}
        detail={detailData}
      />
    </>
  )
}

export default HeroBanner

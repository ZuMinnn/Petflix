import React from 'react'

const CatalogMovieCard = ({
  movie,
  onClick,
  fallbackAlt = 'Phim',
  tags = [],
  subtitle = null,
  onImageError,
  preferBackdrop = false,
}) => {
  const title = movie?.name || movie?.origin_name || 'Phim'
  const year = movie?.year || movie?._tmdb?.release_date?.split('-')[0] || ''
  const displaySub = subtitle ?? year
  const posterSrc = preferBackdrop
    ? movie?._backdrop || movie?._poster || ''
    : movie?._poster || movie?._backdrop || ''

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick(movie)
    }
  }

  return (
    <div
      className='catalog-card'
      role='button'
      tabIndex={0}
      aria-label={title}
      onClick={() => onClick(movie)}
      onKeyDown={handleKeyDown}
    >
      <div className='catalog-poster'>
        <img
          src={posterSrc}
          alt={title || fallbackAlt}
          loading='lazy'
          onError={onImageError}
        />

        <div className='catalog-card-scrim'>
          <div className='catalog-card-footer'>
            <div className='catalog-card-info'>
              <h3>{title}</h3>
              {displaySub && <p className='catalog-card-sub'>{displaySub}</p>}
              {tags.length > 0 && (
                <div className='catalog-tags'>
                  {tags.map((tag, idx) => (
                    <span
                      key={`${tag.label}-${idx}`}
                      className={`catalog-tag ${tag.accent ? 'catalog-tag-accent' : ''}`}
                      title={tag.title}
                    >
                      {tag.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <span className='catalog-play-circle' aria-hidden='true'>
              <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor'>
                <path d='M8 5v14l11-7z' />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CatalogMovieCard

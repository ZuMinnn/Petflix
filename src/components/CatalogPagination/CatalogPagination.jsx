import React from 'react'

const CatalogPagination = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null

  const getPageNumbers = () => {
    const delta = 2
    const range = []
    const rangeWithDots = []

    for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
      range.push(i)
    }

    if (page - delta > 2) {
      rangeWithDots.push(1, '...')
    } else {
      rangeWithDots.push(1)
    }

    rangeWithDots.push(...range)

    if (page + delta < totalPages - 1) {
      rangeWithDots.push('...', totalPages)
    } else if (totalPages > 1) {
      rangeWithDots.push(totalPages)
    }

    return rangeWithDots
  }

  return (
    <nav className='catalog-pagination' aria-label='Phân trang'>
      <button
        type='button'
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className='catalog-page-btn'
        aria-label='Trang trước'
      >
        <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='m15 18-6-6 6-6' />
        </svg>
        <span>Trang trước</span>
      </button>

      <div className='catalog-page-numbers'>
        {getPageNumbers().map((pageNum, index) =>
          pageNum === '...' ? (
            <span key={`dots-${index}`} className='catalog-dots' aria-hidden='true'>
              ...
            </span>
          ) : (
            <button
              type='button'
              key={`page-${pageNum}`}
              className={`catalog-page-btn ${pageNum === page ? 'active' : ''}`}
              aria-current={pageNum === page ? 'page' : undefined}
              onClick={() => onPageChange(pageNum)}
            >
              {pageNum}
            </button>
          )
        )}
      </div>

      <button
        type='button'
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className='catalog-page-btn'
        aria-label='Trang sau'
      >
        <span>Trang sau</span>
        <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='m9 18 6-6-6-6' />
        </svg>
      </button>
    </nav>
  )
}

export default CatalogPagination

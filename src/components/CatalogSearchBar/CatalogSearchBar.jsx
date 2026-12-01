import React from 'react'
import './CatalogSearchBar.css'

const CatalogSearchBar = ({
  inputRef,
  value,
  onChange,
  onClear,
  onSubmit,
  onFocus,
  onBlur,
  onKeyDown,
  placeholder = 'Tìm kiếm phim...',
  submitLabel = 'Tìm kiếm',
  showSubmitButton = true,
  ariaLabel = 'Tìm kiếm nội dung',
  rightSlot = null,
  children = null,
  className = '',
}) => {
  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (onSubmit) onSubmit()
  }

  return (
    <div className={`nf-search-wrapper ${className}`.trim()}>
      <form className='nf-search-bar' onSubmit={handleFormSubmit} role='search'>
        <span className='nf-search-icon' aria-hidden='true'>
          <svg
            width='18'
            height='18'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.85'
            strokeLinecap='round'
            strokeLinejoin='round'
          >
            <circle cx='11' cy='11' r='7' />
            <path d='m20 20-3.5-3.5' />
          </svg>
        </span>

        <input
          ref={inputRef}
          type='search'
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          enterKeyHint='search'
          autoComplete='off'
          className='nf-search-input'
        />

        {value && (
          <button
            type='button'
            className='nf-search-clear'
            onClick={onClear}
            aria-label='Xóa từ khóa tìm kiếm'
            title='Xóa từ khóa'
          >
            <svg
              width='15'
              height='15'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
            >
              <path d='M18 6 6 18M6 6l12 12' />
            </svg>
          </button>
        )}

        {rightSlot}

        {showSubmitButton && (
          <button type='submit' className='nf-search-submit'>
            {submitLabel}
          </button>
        )}
      </form>

      {children}
    </div>
  )
}

export default CatalogSearchBar

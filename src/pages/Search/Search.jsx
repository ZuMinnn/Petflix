import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import './Search.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'
import MovieDetailsPanel from '../../components/MovieDetailsPanel/MovieDetailsPanel'
import { fetchMovieDetailBySlug, searchMovies as searchMoviesAPI, buildPhimApiImageUrl } from '../../services/phimapi'

// ── Static filter data ──────────────────────────────────────────────
const CATEGORIES = [
  { slug: '', name: 'Tất cả thể loại' },
  { slug: 'hanh-dong', name: 'Hành Động' },
  { slug: 'mien-tay', name: 'Miền Tây' },
  { slug: 'tre-em', name: 'Trẻ Em' },
  { slug: 'lich-su', name: 'Lịch Sử' },
  { slug: 'co-trang', name: 'Cổ Trang' },
  { slug: 'chien-tranh', name: 'Chiến Tranh' },
  { slug: 'vien-tuong', name: 'Viễn Tưởng' },
  { slug: 'kinh-di', name: 'Kinh Dị' },
  { slug: 'tai-lieu', name: 'Tài Liệu' },
  { slug: 'bi-an', name: 'Bí Ẩn' },
  { slug: 'phim-18', name: 'Phim 18+' },
  { slug: 'tinh-cam', name: 'Tình Cảm' },
  { slug: 'tam-ly', name: 'Tâm Lý' },
  { slug: 'the-thao', name: 'Thể Thao' },
  { slug: 'phieu-luu', name: 'Phiêu Lưu' },
  { slug: 'am-nhac', name: 'Âm Nhạc' },
  { slug: 'gia-dinh', name: 'Gia Đình' },
  { slug: 'hoc-duong', name: 'Học Đường' },
  { slug: 'hai-huoc', name: 'Hài Hước' },
  { slug: 'hinh-su', name: 'Hình Sự' },
  { slug: 'vo-thuat', name: 'Võ Thuật' },
  { slug: 'khoa-hoc', name: 'Khoa Học' },
  { slug: 'than-thoai', name: 'Thần Thoại' },
  { slug: 'chinh-kich', name: 'Chính Kịch' },
  { slug: 'kinh-dien', name: 'Kinh Điển' },
]

const COUNTRIES = [
  { slug: '', name: 'Tất cả quốc gia' },
  { slug: 'viet-nam', name: 'Việt Nam' },
  { slug: 'trung-quoc', name: 'Trung Quốc' },
  { slug: 'thai-lan', name: 'Thái Lan' },
  { slug: 'hong-kong', name: 'Hồng Kông' },
  { slug: 'phap', name: 'Pháp' },
  { slug: 'duc', name: 'Đức' },
  { slug: 'han-quoc', name: 'Hàn Quốc' },
  { slug: 'au-my', name: 'Âu Mỹ' },
  { slug: 'an-do', name: 'Ấn Độ' },
  { slug: 'nhat-ban', name: 'Nhật Bản' },
  { slug: 'anh', name: 'Anh' },
  { slug: 'my', name: 'Mỹ' },
  { slug: 'dai-loan', name: 'Đài Loan' },
  { slug: 'indonesia', name: 'Indonesia' },
  { slug: 'uc', name: 'Úc' },
  { slug: 'quoc-gia-khac', name: 'Quốc Gia Khác' },
]

const SORT_LANGS = [
  { slug: '', name: 'Tất cả ngôn ngữ' },
  { slug: 'vietsub', name: 'Vietsub' },
  { slug: 'thuyet-minh', name: 'Thuyết Minh' },
  { slug: 'long-tieng', name: 'Lồng Tiếng' },
]

const SORT_FIELDS = [
  { value: 'modified.time', label: 'Mới cập nhật' },
  { value: '_id', label: 'Mặc định' },
  { value: 'year', label: 'Năm phát hành' },
]

const SORT_TYPES = [
  { value: 'desc', label: 'Giảm dần' },
  { value: 'asc', label: 'Tăng dần' },
]

// Generate year list
const currentYear = new Date().getFullYear()
const YEARS = [
  { value: '', label: 'Tất cả năm' },
  ...Array.from({ length: currentYear - 1970 + 1 }, (_, i) => ({
    value: String(currentYear - i),
    label: String(currentYear - i),
  })),
]

const Search = () => {
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalItems, setTotalItems] = useState(0)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [searchHistory, setSearchHistory] = useState([])
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({
    category: '',
    country: '',
    year: '',
    sort_lang: '',
    sort_field: 'modified.time',
    sort_type: 'desc',
  })

  // MovieDetailsPanel state
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [movieDetail, setMovieDetail] = useState(null)
  const [showDetails, setShowDetails] = useState(false)

  const searchInputRef = useRef(null)

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filters.category) count++
    if (filters.country) count++
    if (filters.year) count++
    if (filters.sort_lang) count++
    if (filters.sort_field !== 'modified.time') count++
    if (filters.sort_type !== 'desc') count++
    return count
  }, [filters])

  // ── Search via PhimAPI ────────────────────────────────────────
  const performSearch = useCallback(async (searchKeyword, searchPage, searchFilters) => {
    if (!searchKeyword || searchKeyword.trim().length < 1) {
      setItems([])
      setTotalPages(0)
      setTotalItems(0)
      return
    }

    try {
      setLoading(true)
      setError('')

      const data = await searchMoviesAPI({
        keyword: searchKeyword.trim(),
        page: searchPage,
        limit: 24,
        sort_field: searchFilters.sort_field,
        sort_type: searchFilters.sort_type,
        sort_lang: searchFilters.sort_lang || undefined,
        category: searchFilters.category || undefined,
        country: searchFilters.country || undefined,
        year: searchFilters.year || undefined,
      })

      const list = data?.data?.items || data?.items || []
      const pagination = data?.data?.params?.pagination || {}

      const enriched = list.map((it) => ({
        ...it,
        _poster: it?.poster_url ? buildPhimApiImageUrl(it.poster_url) : '',
        _backdrop: it?.thumb_url ? buildPhimApiImageUrl(it.thumb_url) : '',
      }))

      setItems(enriched)
      setTotalPages(pagination.totalPages || 1)
      setTotalItems(pagination.totalItems || enriched.length)

      if (searchKeyword.trim()) {
        const currentHistory = JSON.parse(localStorage.getItem('searchHistory') || '[]')
        const newHistory = [searchKeyword.trim(), ...currentHistory.filter(h => h !== searchKeyword.trim())].slice(0, 8)
        setSearchHistory(newHistory)
        localStorage.setItem('searchHistory', JSON.stringify(newHistory))
      }
    } catch (e) {
      console.error('❌ Lỗi tìm kiếm:', e)
      setError(e?.message || 'Tìm kiếm thất bại. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [])

  // Load search history
  useEffect(() => {
    const history = JSON.parse(localStorage.getItem('searchHistory') || '[]')
    setSearchHistory(history.slice(0, 8))
  }, [])

  // Debounced search
  useEffect(() => {
    if (!keyword.trim() || keyword.trim().length < 1) {
      setItems([])
      setTotalPages(0)
      setTotalItems(0)
      return
    }

    const timeoutId = setTimeout(() => {
      performSearch(keyword, page, filters)
    }, 600)

    return () => clearTimeout(timeoutId)
  }, [keyword, page, filters, performSearch])

  // Handle movie card click
  const handleMovieClick = async (movie) => {
    setSelectedMovie(movie)
    setMovieDetail(null)
    setShowDetails(true)

    if (!movie?.slug) return

    try {
      const detail = await fetchMovieDetailBySlug(movie.slug)
      setMovieDetail(detail)
    } catch (e) {
      console.error('Error fetching movie details:', e)
    }
  }

  const handleSearchChange = (value) => {
    setKeyword(value)
    setPage(1)
    if (value.trim()) {
      const filtered = searchHistory.filter(h =>
        h.toLowerCase().includes(value.toLowerCase())
      )
      setSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else {
      setShowSuggestions(false)
    }
  }

  const handleSuggestionClick = (suggestion) => {
    setKeyword(suggestion)
    setShowSuggestions(false)
    searchInputRef.current?.focus()
  }

  const clearSearch = () => {
    setKeyword('')
    setItems([])
    setPage(1)
    setTotalPages(0)
    setTotalItems(0)
    setShowSuggestions(false)
    searchInputRef.current?.focus()
  }

  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({ ...prev, [filterType]: value }))
    setPage(1)
  }

  const resetFilters = () => {
    setFilters({
      category: '', country: '', year: '', sort_lang: '',
      sort_field: 'modified.time', sort_type: 'desc',
    })
    setPage(1)
  }

  const removeHistoryItem = (item, e) => {
    e.stopPropagation()
    const newHistory = searchHistory.filter(h => h !== item)
    setSearchHistory(newHistory)
    localStorage.setItem('searchHistory', JSON.stringify(newHistory))
  }

  // Pagination helpers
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

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return
    setPage(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className='search-page'>
      <Navbar />

      <div className='search-list-container'>
        {/* Header */}
        <div className='movies-header'>
          <h1>Tìm kiếm</h1>
          {keyword.trim() && !loading && totalItems > 0 && (
            <p>Trang {page} / {totalPages} • {totalItems.toLocaleString()} kết quả</p>
          )}
        </div>

        {/* Search Bar — same structure as AnimeList */}
        <div className='search-bar-container'>
          <div className='search-bar'>
            <input
              ref={searchInputRef}
              type='text'
              placeholder='Tìm kiếm phim, diễn viên, đạo diễn...'
              value={keyword}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => {
                if (keyword.trim() && suggestions.length > 0) setShowSuggestions(true)
                else if (!keyword.trim() && searchHistory.length > 0) {
                  setSuggestions(searchHistory)
                  setShowSuggestions(true)
                }
              }}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className='search-input'
            />
            {keyword && (
              <button className='search-clear' onClick={clearSearch}>✕</button>
            )}
            <button
              className={`filter-btn ${showFilters ? 'active' : ''}`}
              onClick={() => setShowFilters(!showFilters)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="6" y1="12" x2="18" y2="12" />
                <line x1="8" y1="18" x2="16" y2="18" />
              </svg>
              Bộ lọc
              {activeFilterCount > 0 && (
                <span className="filter-badge">{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div className='search-suggestions'>
              {suggestions.map((suggestion, idx) => (
                <div
                  key={idx}
                  className='suggestion-item'
                  onClick={() => handleSuggestionClick(suggestion)}
                >
                  <span className="suggestion-text">{suggestion}</span>
                  {!keyword.trim() && (
                    <button className="suggestion-remove" onClick={(e) => removeHistoryItem(suggestion, e)}>✕</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Filters Panel */}
        <div className={`search-filters-panel ${showFilters ? 'show' : ''}`}>
          <div className="filters-grid">
            <div className="filter-group">
              <label>Thể loại</label>
              <select value={filters.category} onChange={(e) => handleFilterChange('category', e.target.value)}>
                {CATEGORIES.map(cat => (
                  <option key={cat.slug} value={cat.slug}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Quốc gia</label>
              <select value={filters.country} onChange={(e) => handleFilterChange('country', e.target.value)}>
                {COUNTRIES.map(c => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Năm</label>
              <select value={filters.year} onChange={(e) => handleFilterChange('year', e.target.value)}>
                {YEARS.map(y => (
                  <option key={y.value} value={y.value}>{y.label}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Ngôn ngữ</label>
              <select value={filters.sort_lang} onChange={(e) => handleFilterChange('sort_lang', e.target.value)}>
                {SORT_LANGS.map(lang => (
                  <option key={lang.slug} value={lang.slug}>{lang.name}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Sắp xếp theo</label>
              <select value={filters.sort_field} onChange={(e) => handleFilterChange('sort_field', e.target.value)}>
                {SORT_FIELDS.map(sf => (
                  <option key={sf.value} value={sf.value}>{sf.label}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Thứ tự</label>
              <select value={filters.sort_type} onChange={(e) => handleFilterChange('sort_type', e.target.value)}>
                {SORT_TYPES.map(st => (
                  <option key={st.value} value={st.value}>{st.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Active filter tags */}
          {activeFilterCount > 0 && (
            <div className="active-filters">
              {filters.category && (
                <span className="filter-tag">
                  {CATEGORIES.find(c => c.slug === filters.category)?.name}
                  <button onClick={() => handleFilterChange('category', '')}>✕</button>
                </span>
              )}
              {filters.country && (
                <span className="filter-tag">
                  {COUNTRIES.find(c => c.slug === filters.country)?.name}
                  <button onClick={() => handleFilterChange('country', '')}>✕</button>
                </span>
              )}
              {filters.year && (
                <span className="filter-tag">
                  Năm {filters.year}
                  <button onClick={() => handleFilterChange('year', '')}>✕</button>
                </span>
              )}
              {filters.sort_lang && (
                <span className="filter-tag">
                  {SORT_LANGS.find(l => l.slug === filters.sort_lang)?.name}
                  <button onClick={() => handleFilterChange('sort_lang', '')}>✕</button>
                </span>
              )}
              <button className="filter-reset-link" onClick={resetFilters}>Xóa tất cả</button>
            </div>
          )}
        </div>

        {/* Error */}
        {error && <div className='error-message'>{error}</div>}

        {/* Loading */}
        {loading ? (
          <div className='loading-container'>
            <div className='loading-grid'>
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={`skeleton-${i}`} className='movie-card-skeleton'></div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Movies Grid — same structure as AnimeList */}
            <div className='movies-grid'>
              {items.map((movie, idx) => (
                <div
                  key={movie?.slug || idx}
                  className='movie-card'
                  onClick={() => handleMovieClick(movie)}
                >
                  <div className='movie-poster'>
                    <img
                      src={movie?._poster || movie?._backdrop || ''}
                      alt={movie?.name || movie?.origin_name || 'movie'}
                      loading='lazy'
                      onError={(e) => { e.target.src = movie?._backdrop || '' }}
                    />
                    <div className='movie-overlay'>
                      <div className='movie-info'>
                        <h3>{movie?.name || movie?.origin_name}</h3>
                        <p>{movie?.year}{movie?.time ? ` • ${movie.time}` : ''}</p>
                        {movie?.quality && <span className='quality'>{movie.quality}</span>}
                        {movie?.lang && <span className='lang-tag'>{movie.lang}</span>}
                        {movie?.episode_current && (
                          <span className='episode-tag'>{movie.episode_current}</span>
                        )}
                      </div>
                      <button className='play-btn'>▶</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* No Results */}
            {keyword.trim() && items.length === 0 && !error && (
              <div className='no-results'>
                <h3>Không tìm thấy kết quả cho "{keyword}"</h3>
                <p>Thử thay đổi từ khóa hoặc điều chỉnh bộ lọc</p>
              </div>
            )}

            {/* Pagination — same structure as AnimeList */}
            {totalPages > 1 && (
              <div className='pagination'>
                <button
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  className='pagination-btn'
                >
                  ← Trang trước
                </button>

                <div className='page-numbers'>
                  {getPageNumbers().map((pageNum, index) => (
                    pageNum === '...' ? (
                      <span key={`dots-${index}`} className='dots'>...</span>
                    ) : (
                      <button
                        key={`page-${pageNum}`}
                        className={`page-btn ${pageNum === page ? 'active' : ''}`}
                        onClick={() => handlePageChange(pageNum)}
                      >
                        {pageNum}
                      </button>
                    )
                  ))}
                </div>

                <button
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  className='pagination-btn'
                >
                  Trang sau →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Footer />

      {/* Movie Details Panel */}
      <MovieDetailsPanel
        open={showDetails}
        onClose={() => setShowDetails(false)}
        movie={selectedMovie}
        detail={movieDetail}
      />
    </div>
  )
}

export default Search

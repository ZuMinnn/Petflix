import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import '../../styles/catalog.css'
import './Search.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'
import MovieDetailsPanel from '../../components/MovieDetailsPanel/MovieDetailsPanel'
import CatalogSearchBar from '../../components/CatalogSearchBar/CatalogSearchBar'
import CatalogMovieCard from '../../components/CatalogMovieCard/CatalogMovieCard'
import CatalogPagination from '../../components/CatalogPagination/CatalogPagination'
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
  const navigate = useNavigate()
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

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return
    setPage(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const filterToggleButton = (
    <button
      type='button'
      className={`nf-filter-btn ${showFilters ? 'active' : ''}`}
      onClick={() => setShowFilters(!showFilters)}
      aria-expanded={showFilters}
    >
      <svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
        <line x1='4' y1='6' x2='20' y2='6' />
        <line x1='7' y1='12' x2='17' y2='12' />
        <line x1='10' y1='18' x2='14' y2='18' />
      </svg>
      <span>Bộ lọc</span>
      {activeFilterCount > 0 && <span className='nf-filter-badge'>{activeFilterCount}</span>}
    </button>
  )

  return (
    <div className='catalog-page search-page'>
      <Navbar />

      <main className='catalog-container'>
        <header className='catalog-header search-header'>
          <div className='catalog-header-left'>
            <button type='button' onClick={() => navigate('/')} className='catalog-breadcrumb'>
              <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='m15 18-6-6 6-6' />
              </svg>
              <span>Trang chủ</span>
            </button>
            <div className='catalog-title-row'>
              <h1 className='catalog-title'>Tìm kiếm</h1>
              {keyword.trim() && !loading && totalItems > 0 && (
                <span className='catalog-meta'>
                  Trang {page} / {totalPages} • {totalItems.toLocaleString()} kết quả
                </span>
              )}
            </div>
          </div>
        </header>

        <section className='search-controls-section'>
          <CatalogSearchBar
            inputRef={searchInputRef}
            value={keyword}
            onChange={(e) => handleSearchChange(e.target.value)}
            onClear={clearSearch}
            onSubmit={() => {
              setShowSuggestions(false)
              performSearch(keyword, 1, filters)
            }}
            onFocus={() => {
              if (keyword.trim() && suggestions.length > 0) setShowSuggestions(true)
              else if (!keyword.trim() && searchHistory.length > 0) {
                setSuggestions(searchHistory)
                setShowSuggestions(true)
              }
            }}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            placeholder='Tìm kiếm phim, diễn viên, đạo diễn...'
            showSubmitButton={false}
            ariaLabel='Tìm kiếm phim'
            rightSlot={filterToggleButton}
            className='search-page-bar'
          >
            {showSuggestions && suggestions.length > 0 && (
              <div className='search-suggestions' role='listbox' aria-label='Gợi ý tìm kiếm'>
                {suggestions.map((suggestion, idx) => (
                  <div
                    key={idx}
                    className='suggestion-item'
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSuggestionClick(suggestion)
                    }}
                  >
                    <svg
                      className='suggestion-icon'
                      width='14'
                      height='14'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      aria-hidden='true'
                    >
                      <circle cx='12' cy='12' r='9' />
                      <polyline points='12 7 12 12 15 14' />
                    </svg>
                    <span className='suggestion-text'>{suggestion}</span>
                    {!keyword.trim() && (
                      <button
                        type='button'
                        className='suggestion-remove'
                        aria-label={`Xóa ${suggestion} khỏi lịch sử`}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          removeHistoryItem(suggestion, e)
                        }}
                      >
                        <svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                          <path d='M18 6 6 18M6 6l12 12' />
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CatalogSearchBar>

          <div className={`search-filters-panel ${showFilters ? 'show' : ''}`}>
            <div className='filters-grid'>
              <div className='filter-group'>
                <label htmlFor='filter-category'>Thể loại</label>
                <select id='filter-category' value={filters.category} onChange={(e) => handleFilterChange('category', e.target.value)}>
                  {CATEGORIES.map(cat => (
                    <option key={cat.slug} value={cat.slug}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div className='filter-group'>
                <label htmlFor='filter-country'>Quốc gia</label>
                <select id='filter-country' value={filters.country} onChange={(e) => handleFilterChange('country', e.target.value)}>
                  {COUNTRIES.map(c => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className='filter-group'>
                <label htmlFor='filter-year'>Năm</label>
                <select id='filter-year' value={filters.year} onChange={(e) => handleFilterChange('year', e.target.value)}>
                  {YEARS.map(y => (
                    <option key={y.value} value={y.value}>{y.label}</option>
                  ))}
                </select>
              </div>
              <div className='filter-group'>
                <label htmlFor='filter-lang'>Ngôn ngữ</label>
                <select id='filter-lang' value={filters.sort_lang} onChange={(e) => handleFilterChange('sort_lang', e.target.value)}>
                  {SORT_LANGS.map(lang => (
                    <option key={lang.slug} value={lang.slug}>{lang.name}</option>
                  ))}
                </select>
              </div>
              <div className='filter-group'>
                <label htmlFor='filter-sort-field'>Sắp xếp theo</label>
                <select id='filter-sort-field' value={filters.sort_field} onChange={(e) => handleFilterChange('sort_field', e.target.value)}>
                  {SORT_FIELDS.map(sf => (
                    <option key={sf.value} value={sf.value}>{sf.label}</option>
                  ))}
                </select>
              </div>
              <div className='filter-group'>
                <label htmlFor='filter-sort-type'>Thứ tự</label>
                <select id='filter-sort-type' value={filters.sort_type} onChange={(e) => handleFilterChange('sort_type', e.target.value)}>
                  {SORT_TYPES.map(st => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {activeFilterCount > 0 && (
              <div className='active-filters'>
                {filters.category && (
                  <span className='filter-tag'>
                    {CATEGORIES.find(c => c.slug === filters.category)?.name}
                    <button type='button' aria-label='Bỏ lọc thể loại' onClick={() => handleFilterChange('category', '')}>×</button>
                  </span>
                )}
                {filters.country && (
                  <span className='filter-tag'>
                    {COUNTRIES.find(c => c.slug === filters.country)?.name}
                    <button type='button' aria-label='Bỏ lọc quốc gia' onClick={() => handleFilterChange('country', '')}>×</button>
                  </span>
                )}
                {filters.year && (
                  <span className='filter-tag'>
                    Năm {filters.year}
                    <button type='button' aria-label='Bỏ lọc năm' onClick={() => handleFilterChange('year', '')}>×</button>
                  </span>
                )}
                {filters.sort_lang && (
                  <span className='filter-tag'>
                    {SORT_LANGS.find(l => l.slug === filters.sort_lang)?.name}
                    <button type='button' aria-label='Bỏ lọc ngôn ngữ' onClick={() => handleFilterChange('sort_lang', '')}>×</button>
                  </span>
                )}
                <button type='button' className='filter-reset-link' onClick={resetFilters}>
                  Xóa tất cả
                </button>
              </div>
            )}
          </div>
        </section>

        {error && <div className='catalog-error'>{error}</div>}

        {loading ? (
          <div className='catalog-loading-state'>
            <div className='catalog-grid'>
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={`skeleton-${i}`} className='catalog-skeleton'></div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {!keyword.trim() && items.length === 0 && !error && (
              <div className='search-idle-state'>
                <p className='search-idle-text'>Nhập tên phim, diễn viên hoặc đạo diễn để tìm kiếm trong kho phim.</p>
                {searchHistory.length > 0 && (
                  <div className='search-recent-block'>
                    <span className='search-recent-label'>Tìm kiếm gần đây</span>
                    <div className='search-recent-chips'>
                      {searchHistory.map((item, idx) => (
                        <button
                          key={idx}
                          type='button'
                          className='search-recent-chip'
                          onClick={() => handleSuggestionClick(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className='catalog-grid'>
              {items.map((movie, idx) => {
                const tags = []
                if (movie?.quality) tags.push({ label: movie.quality, accent: true })
                if (movie?.lang) tags.push({ label: movie.lang })
                if (movie?.episode_current) tags.push({ label: movie.episode_current })

                const subtitle = [movie?.year, movie?.time].filter(Boolean).join(' • ')

                return (
                  <CatalogMovieCard
                    key={movie?.slug || idx}
                    movie={movie}
                    onClick={handleMovieClick}
                    fallbackAlt='Phim'
                    subtitle={subtitle}
                    tags={tags}
                    onImageError={(e) => {
                      if (movie?._backdrop && e.target.src !== movie._backdrop) {
                        e.target.src = movie._backdrop
                      }
                    }}
                  />
                )
              })}
            </div>

            {keyword.trim() && items.length === 0 && !error && (
              <div className='catalog-empty'>
                <h3>Không tìm thấy kết quả cho "{keyword}"</h3>
                <p>Thử thay đổi từ khóa hoặc điều chỉnh bộ lọc tìm kiếm.</p>
                {activeFilterCount > 0 && (
                  <div className='catalog-empty-actions'>
                    <button type='button' className='catalog-btn-secondary' onClick={resetFilters}>
                      Đặt lại bộ lọc
                    </button>
                  </div>
                )}
              </div>
            )}

            <CatalogPagination page={page} totalPages={totalPages} onPageChange={handlePageChange} />
          </>
        )}
      </main>

      <Footer />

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

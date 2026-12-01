import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import '../../styles/catalog.css'
import './Search.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'
import MovieDetailsPanel from '../../components/MovieDetailsPanel/MovieDetailsPanel'
import CatalogSearchBar from '../../components/CatalogSearchBar/CatalogSearchBar'
import CatalogMovieCard from '../../components/CatalogMovieCard/CatalogMovieCard'
import CatalogPagination from '../../components/CatalogPagination/CatalogPagination'
import {
  fetchMovieDetailBySlug,
  searchMovies as searchMoviesAPI,
  browseMovies,
  buildPhimApiImageUrl,
} from '../../services/phimapi'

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

const QUICK_EXPLORE = [
  { label: 'Hành Động', type: 'category', value: 'hanh-dong' },
  { label: 'Kinh Dị', type: 'category', value: 'kinh-di' },
  { label: 'Tình Cảm', type: 'category', value: 'tinh-cam' },
  { label: 'Hàn Quốc', type: 'country', value: 'han-quoc' },
  { label: 'Nhật Bản', type: 'country', value: 'nhat-ban' },
  { label: 'Trung Quốc', type: 'country', value: 'trung-quoc' },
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

  // ── Search or Browse via PhimAPI ──────────────────────────────
  const performQuery = useCallback(async (searchKeyword, searchPage, searchFilters) => {
    const trimmed = searchKeyword.trim()
    try {
      setLoading(true)
      setError('')

      const commonParams = {
        page: searchPage,
        limit: 24,
        sort_field: searchFilters.sort_field,
        sort_type: searchFilters.sort_type,
        sort_lang: searchFilters.sort_lang || undefined,
        category: searchFilters.category || undefined,
        country: searchFilters.country || undefined,
        year: searchFilters.year || undefined,
      }

      const data = trimmed
        ? await searchMoviesAPI({ keyword: trimmed, ...commonParams })
        : await browseMovies(commonParams)

      const list = data?.data?.items || data?.items || []
      const pagination = data?.data?.params?.pagination || data?.pagination || {}

      const enriched = list.map((it) => ({
        ...it,
        _poster: it?.poster_url ? buildPhimApiImageUrl(it.poster_url) : '',
        _backdrop: it?.thumb_url ? buildPhimApiImageUrl(it.thumb_url) : '',
      }))

      setItems(enriched)
      setTotalPages(pagination.totalPages || 1)
      setTotalItems(pagination.totalItems || enriched.length)

      if (trimmed) {
        const currentHistory = JSON.parse(localStorage.getItem('searchHistory') || '[]')
        const newHistory = [trimmed, ...currentHistory.filter((h) => h !== trimmed)].slice(0, 8)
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

  // Fetch on keyword / page / filters change (instant when browsing, debounced when typing)
  useEffect(() => {
    const delay = keyword.trim() ? 450 : 0
    const timeoutId = setTimeout(() => {
      performQuery(keyword, page, filters)
    }, delay)

    return () => clearTimeout(timeoutId)
  }, [keyword, page, filters, performQuery])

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
    setPage(1)
    setShowSuggestions(false)
    searchInputRef.current?.focus()
  }

  const handleQuickExplore = (item) => {
    if (item.type === 'history') {
      setKeyword(item.value)
      setPage(1)
      return
    }
    setKeyword('')
    setFilters((prev) => ({
      ...prev,
      category: item.type === 'category' ? item.value : '',
      country: item.type === 'country' ? item.value : '',
    }))
    setPage(1)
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

  const sectionHeading = useMemo(() => {
    if (keyword.trim()) {
      return `Kết quả cho "${keyword.trim()}"`
    }
    if (activeFilterCount > 0) {
      return 'Phim phù hợp với bộ lọc'
    }
    return 'Được tìm kiếm nhiều nhất'
  }, [keyword, activeFilterCount])

  return (
    <div className='catalog-page search-page'>
      <Navbar />

      <main className='catalog-container search-container'>
        {/* Top Netflix Search Strip */}
        <section className='search-controls-section' aria-label='Thanh tìm kiếm và bộ lọc'>
          <div className='search-bar-row'>
            <CatalogSearchBar
              inputRef={searchInputRef}
              value={keyword}
              onChange={(e) => handleSearchChange(e.target.value)}
              onClear={clearSearch}
              onSubmit={() => {
                setShowSuggestions(false)
                performQuery(keyword, 1, filters)
              }}
              onFocus={() => {
                if (keyword.trim() && suggestions.length > 0) setShowSuggestions(true)
                else if (!keyword.trim() && searchHistory.length > 0) {
                  setSuggestions(searchHistory)
                  setShowSuggestions(true)
                }
              }}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              placeholder='Tên phim, diễn viên, thể loại...'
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
          </div>

          {/* Netflix "Explore titles related to:" pipe-separated rail */}
          <div className='nf-explore-rail'>
            <span className='nf-explore-label'>Khám phá liên quan đến:</span>
            <div className='nf-explore-links'>
              {searchHistory.slice(0, 4).map((term, idx) => (
                <button
                  key={`hist-${idx}`}
                  type='button'
                  className={`nf-explore-link ${keyword.trim() === term ? 'active' : ''}`}
                  onClick={() => handleQuickExplore({ type: 'history', value: term })}
                >
                  {term}
                </button>
              ))}
              {QUICK_EXPLORE.map((item) => {
                const isActive =
                  (item.type === 'category' && filters.category === item.value) ||
                  (item.type === 'country' && filters.country === item.value)
                return (
                  <button
                    key={`${item.type}-${item.value}`}
                    type='button'
                    className={`nf-explore-link ${isActive ? 'active' : ''}`}
                    onClick={() => handleQuickExplore(item)}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Collapsible Netflix Filters Bar */}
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

        <div className='search-results-header'>
          <h1 className='search-section-heading'>{sectionHeading}</h1>
          {!loading && totalItems > 0 && (
            <span className='catalog-meta'>
              {totalItems.toLocaleString()} phim • Trang {page} / {totalPages}
            </span>
          )}
        </div>

        {error && <div className='catalog-error'>{error}</div>}

        {loading ? (
          <div className='catalog-loading-state'>
            <div className='search-landscape-grid'>
              {Array.from({ length: 15 }).map((_, i) => (
                <div key={`skeleton-${i}`} className='catalog-skeleton search-skeleton-landscape'></div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className='search-landscape-grid'>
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
                    preferBackdrop
                    onImageError={(e) => {
                      if (movie?._poster && e.target.src !== movie._poster) {
                        e.target.src = movie._poster
                      }
                    }}
                  />
                )
              })}
            </div>

            {items.length === 0 && !error && (
              <div className='catalog-empty'>
                <h3>
                  {keyword.trim()
                    ? `Không tìm thấy kết quả cho "${keyword}"`
                    : 'Không tìm thấy phim phù hợp'}
                </h3>
                <p>Thử từ khóa khác hoặc điều chỉnh lại bộ lọc.</p>
                {(activeFilterCount > 0 || keyword.trim()) && (
                  <div className='catalog-empty-actions'>
                    {keyword.trim() && (
                      <button type='button' className='catalog-btn-primary' onClick={clearSearch}>
                        Xóa từ khóa
                      </button>
                    )}
                    {activeFilterCount > 0 && (
                      <button type='button' className='catalog-btn-secondary' onClick={resetFilters}>
                        Đặt lại bộ lọc
                      </button>
                    )}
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

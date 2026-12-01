import React, { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import '../../styles/catalog.css'
import './SimpleMovies.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'
import MovieDetailsPanel from '../../components/MovieDetailsPanel/MovieDetailsPanel'
import CatalogMovieCard from '../../components/CatalogMovieCard/CatalogMovieCard'
import CatalogPagination from '../../components/CatalogPagination/CatalogPagination'
import { fetchLatestMoviesV3, fetchMovieDetailBySlug, searchMovies, buildPhimApiImageUrl } from '../../services/phimapi'
import { fetchTmdbById, buildTmdbImagePath } from '../../services/tmdb'

const SimpleMovies = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  
  // Get params from URL
  const page = parseInt(searchParams.get('page')) || 1
  const keyword = searchParams.get('keyword') || ''
  
  // States
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  
  // Movie details panel
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [movieDetail, setMovieDetail] = useState(null)
  const [showDetails, setShowDetails] = useState(false)
  const [, setDetailLoading] = useState(false)
  
  // Search states
  const [allSearchResults, setAllSearchResults] = useState([]) // Store all search results
  const [isSearchMode, setIsSearchMode] = useState(!!keyword)
  
  // Page title
  const pageTitle = keyword ? `Kết quả cho "${keyword}"` : 'Tất cả phim'
  
  // Advanced search with multiple strategies
  const searchMultiplePages = async (searchKeyword, maxPages = 30) => {
    const allMovies = []
    
    // Strategy 1: Direct keyword search across multiple pages
    const directSearchPromises = []
    for (let page = 1; page <= maxPages; page++) {
      directSearchPromises.push(
        searchMovies({ 
          keyword: searchKeyword.trim(), 
          page, 
          limit: 64,
          sort_field: 'modified.time',
          sort_type: 'desc'
        }).catch(() => ({ items: [] }))
      )
    }
    
    const directResults = await Promise.allSettled(directSearchPromises)
    directResults.forEach((result) => {
      if (result.status === 'fulfilled' && result.value?.items) {
        allMovies.push(...result.value.items)
      }
    })
    
    // Strategy 2: Split keyword and search each word
    const words = searchKeyword.trim().split(/\s+/).filter(word => word.length > 2)
    if (words.length > 1) {
      for (const word of words) {
        const wordSearchPromises = []
        for (let page = 1; page <= Math.min(10, maxPages); page++) {
          wordSearchPromises.push(
            searchMovies({ 
              keyword: word, 
              page, 
              limit: 64,
              sort_field: 'modified.time',
              sort_type: 'desc'
            }).catch(() => ({ items: [] }))
          )
        }
        
        const wordResults = await Promise.allSettled(wordSearchPromises)
        wordResults.forEach((result) => {
          if (result.status === 'fulfilled' && result.value?.items) {
            allMovies.push(...result.value.items)
          }
        })
      }
    }
    
    // Strategy 3: Alternative search terms for Vietnamese
    const vietnameseAlternatives = {
      'sát thủ': ['killer', 'assassin', 'hitman', 'sat thu', 'sat', 'thu', 'john wick', 'agent'],
      'sat thu': ['killer', 'assassin', 'hitman', 'sát thủ', 'sat', 'thu', 'john wick', 'agent'],
      'ma lai': ['zombie', 'undead', 'walking dead', 'ma', 'lai'],
      'siêu anh hùng': ['superhero', 'hero', 'marvel', 'dc', 'superman', 'batman', 'avengers'],
      'kinh dị': ['horror', 'scary', 'terror', 'kinh', 'di'],
      'hành động': ['action', 'fight', 'hanh dong'],
      'tình cảm': ['romance', 'love', 'tinh cam'],
      'hài hước': ['comedy', 'funny', 'hai huoc'],
      'phiêu lưu': ['adventure', 'phieu luu'],
      'khoa học viễn tưởng': ['sci-fi', 'science fiction', 'khoa hoc vien tuong'],
      'chiến tranh': ['war', 'chien tranh'],
      'gia đình': ['family', 'gia dinh'],
      'tội phạm': ['crime', 'criminal', 'toi pham']
    }
    
          const alternatives = vietnameseAlternatives[searchKeyword.toLowerCase()] || []
      if (alternatives.length > 0) {
        for (const alt of alternatives) {
        const altSearchPromises = []
        for (let page = 1; page <= Math.min(5, maxPages); page++) {
          altSearchPromises.push(
            searchMovies({ 
              keyword: alt, 
              page, 
              limit: 64,
              sort_field: 'modified.time',
              sort_type: 'desc'
            }).catch(() => ({ items: [] }))
          )
        }
        
        const altResults = await Promise.allSettled(altSearchPromises)
        altResults.forEach((result) => {
          if (result.status === 'fulfilled' && result.value?.items) {
            allMovies.push(...result.value.items)
          }
        })
      }
    }
    
    // Strategy 4: If no results, search in latest movies and filter locally
    if (allMovies.length === 0) {
      
      try {
        // Get latest movies from multiple pages
        const latestMoviesPromises = []
        for (let page = 1; page <= 10; page++) {
          latestMoviesPromises.push(
            fetchLatestMoviesV3(page).catch(() => ({ items: [] }))
          )
        }
        
        const latestResults = await Promise.allSettled(latestMoviesPromises)
        const latestMovies = []
        
        latestResults.forEach((result) => {
          if (result.status === 'fulfilled' && result.value?.items) {
            latestMovies.push(...result.value.items)
          }
        })
        
        // Local search/filter
        const searchTerms = [
          searchKeyword.toLowerCase(),
          ...words.map(w => w.toLowerCase()),
          ...alternatives.map(a => a.toLowerCase())
        ]
        
        const localMatches = latestMovies.filter(movie => {
          const title = (movie.name || movie.origin_name || '').toLowerCase()
          const content = (movie.content || '').toLowerCase()
          
          return searchTerms.some(term => 
            title.includes(term) || content.includes(term)
          )
        })
        
        allMovies.push(...localMatches)
        
      } catch (error) {
        console.error('Strategy 4 failed:', error)
      }
    }
    
    // Remove duplicates based on slug
    const uniqueMovies = allMovies.filter((movie, index, self) => 
      index === self.findIndex(m => m.slug === movie.slug)
    )
    
    // Filter and rank by relevance
    const rankedMovies = uniqueMovies.map(movie => ({
      ...movie,
      relevanceScore: calculateRelevance(movie, searchKeyword, words, alternatives)
    })).sort((a, b) => b.relevanceScore - a.relevanceScore)
    
    return rankedMovies
  }
  
  // Calculate relevance score for ranking
  const calculateRelevance = (movie, originalKeyword, words, alternatives) => {
    let score = 0
    const title = (movie.name || movie.origin_name || '').toLowerCase()
    const content = (movie.content || '').toLowerCase()
    const originalLower = originalKeyword.toLowerCase()
    
    // Exact match in title gets highest score
    if (title.includes(originalLower)) score += 100
    
    // Partial matches in title
    words.forEach(word => {
      if (title.includes(word.toLowerCase())) score += 50
    })
    
    // Alternative matches
    alternatives.forEach(alt => {
      if (title.includes(alt.toLowerCase())) score += 30
    })
    
    // Content matches
    if (content.includes(originalLower)) score += 20
    words.forEach(word => {
      if (content.includes(word.toLowerCase())) score += 10
    })
    
    // Year bonus (newer movies get slight preference)
    if (movie.year && movie.year > 2020) score += 5
    if (movie.year && movie.year > 2015) score += 2
    
    return score
  }

  // Load movies function
  const loadMovies = async (pageNum, searchKeyword = '') => {
    try {
      setLoading(true)
      setError('')
      
      let movieList = []
      const itemsPerPage = 64
      
      if (searchKeyword.trim()) {
        setIsSearchMode(true)
        
        // Check if we already have search results
        if (allSearchResults.length === 0 || allSearchResults[0]?.searchKeyword !== searchKeyword.trim()) {
          // Perform comprehensive search across multiple pages
          const searchResults = await searchMultiplePages(searchKeyword.trim())
          
          // Store search results with metadata
          const resultsWithMetadata = searchResults.map(movie => ({
            ...movie,
            searchKeyword: searchKeyword.trim()
          }))
          
          setAllSearchResults(resultsWithMetadata)
          
          // Calculate pagination for search results
          const totalSearchResults = resultsWithMetadata.length
          const searchTotalPages = Math.ceil(totalSearchResults / itemsPerPage)
          setTotalPages(Math.max(1, searchTotalPages))
          setTotalItems(totalSearchResults)
          
          // Get movies for current page
          const startIndex = (pageNum - 1) * itemsPerPage
          const endIndex = startIndex + itemsPerPage
          movieList = resultsWithMetadata.slice(startIndex, endIndex)
          
        } else {
          // Use cached search results
          const startIndex = (pageNum - 1) * itemsPerPage
          const endIndex = startIndex + itemsPerPage
          movieList = allSearchResults.slice(startIndex, endIndex)
          
          // Update pagination
          const totalSearchResults = allSearchResults.length
          const searchTotalPages = Math.ceil(totalSearchResults / itemsPerPage)
          setTotalPages(Math.max(1, searchTotalPages))
          setTotalItems(totalSearchResults)
        }
      } else {
        setIsSearchMode(false)
        setAllSearchResults([]) // Clear search results
        
        // Fetch data from latest movies API (all movies)
        const data = await fetchLatestMoviesV3(pageNum)
        
        // Extract movies and pagination info
        movieList = Array.isArray(data?.items || data?.data) ? (data.items || data.data) : []
        
        // Set pagination info
        if (data?.pagination) {
          setTotalPages(data.pagination.totalPages || 1)
          setTotalItems(data.pagination.totalItems || movieList.length)
        } else {
          // Fallback if no pagination info
          setTotalPages(Math.max(1, pageNum))
          setTotalItems(movieList.length)
        }
      }
      
      // Enrich with TMDB data
      const enrichedMovies = await Promise.all(movieList.map(async (movie) => {
        const tmdbId = movie?.tmdb?.id
        const mediaType = movie?.type === 'series' ? 'tv' : 'movie'
        
        try {
          if (tmdbId) {
            const tmdb = await fetchTmdbById(tmdbId, mediaType)
            return {
              ...movie,
              _tmdb: tmdb,
              _poster: buildTmdbImagePath(tmdb?.poster_path, 'w342') || buildPhimApiImageUrl(movie?.poster_url) || buildPhimApiImageUrl(movie?.thumb_url) || '',
              _backdrop: buildTmdbImagePath(tmdb?.backdrop_path, 'w780') || buildPhimApiImageUrl(movie?.thumb_url) || buildPhimApiImageUrl(movie?.poster_url) || '',
            }
          } else {
            // No TMDB, use original data
            return {
              ...movie,
              _tmdb: null,
              _poster: buildPhimApiImageUrl(movie?.poster_url) || buildPhimApiImageUrl(movie?.thumb_url) || '',
              _backdrop: buildPhimApiImageUrl(movie?.thumb_url) || buildPhimApiImageUrl(movie?.poster_url) || '',
            }
          }
        } catch (e) {
          console.error('TMDB fetch error for', tmdbId, e)
          return {
            ...movie,
            _tmdb: null,
            _poster: buildPhimApiImageUrl(movie?.poster_url) || buildPhimApiImageUrl(movie?.thumb_url) || '',
            _backdrop: buildPhimApiImageUrl(movie?.thumb_url) || buildPhimApiImageUrl(movie?.poster_url) || '',
          }
        }
      }))
      
      setMovies(enrichedMovies)
      
    } catch (e) {
      console.error('Load movies error:', e)
      setError(e?.message || 'Không thể tải danh sách phim')
    } finally {
      setLoading(false)
    }
  }

  // Load movies when page or keyword changes
  useEffect(() => {
    loadMovies(page, keyword)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, keyword])
  
  // Update search mode state when URL changes
  useEffect(() => {
    setIsSearchMode(!!keyword)
    // Clear search results if keyword changes
    if (!keyword) {
      setAllSearchResults([])
    }
  }, [keyword])

  // Handle page change
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return
    
    const params = { page: newPage.toString() }
    if (keyword) params.keyword = keyword
    
    setSearchParams(params)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  
  // Clear search
  const clearSearch = () => {
    setSearchParams({ page: '1' })
  }

  // Handle movie click
  const handleMovieClick = async (movie) => {
    setSelectedMovie(movie)
    setMovieDetail(null)
    setShowDetails(true)

    if (!movie?.slug) return

    try {
      setDetailLoading(true)
      const detail = await fetchMovieDetailBySlug(movie.slug)
      setMovieDetail(detail)
    } catch (e) {
      console.error('Error fetching movie details:', e)
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className='catalog-page simple-movies-page'>
      <Navbar />

      <main className='catalog-container'>
        <header className='catalog-header'>
          <div className='catalog-header-left'>
            <button type='button' onClick={() => navigate('/')} className='catalog-breadcrumb'>
              <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='m15 18-6-6 6-6' />
              </svg>
              <span>Trang chủ</span>
            </button>
            <div className='catalog-title-row'>
              <h1 className='catalog-title'>{pageTitle}</h1>
              <span className='catalog-meta'>
                Trang {page} / {totalPages} • {totalItems.toLocaleString()} phim
              </span>
            </div>
          </div>
        </header>

        {keyword && (
          <div className='catalog-search-active-bar'>
            <span>
              Đang hiển thị kết quả cho <strong>"{keyword}"</strong>
            </span>
            <button type='button' className='catalog-reset-btn' onClick={clearSearch}>
              Xem tất cả phim
            </button>
          </div>
        )}

        {error && <div className='catalog-error'>{error}</div>}

        {loading ? (
          <div className='catalog-loading-state'>
            {isSearchMode && keyword ? (
              <div className='catalog-search-loading'>
                <div className='catalog-spinner'></div>
                <p className='catalog-search-loading-title'>Đang tìm kiếm "{keyword}"...</p>
                <p className='catalog-search-loading-sub'>Đang quét danh mục phim và các từ khóa liên quan</p>
              </div>
            ) : (
              <div className='catalog-grid'>
                {Array.from({ length: 20 }).map((_, i) => (
                  <div key={i} className='catalog-skeleton'></div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className='catalog-grid'>
              {movies.map((movie, index) => {
                const tags = []
                if (movie?.quality) tags.push({ label: movie.quality, accent: true })
                if (movie?.lang) tags.push({ label: movie.lang })

                return (
                  <CatalogMovieCard
                    key={movie.slug ? `movie-${movie.slug}` : `movie-index-${index}`}
                    movie={movie}
                    onClick={handleMovieClick}
                    fallbackAlt='Phim'
                    tags={tags}
                  />
                )
              })}
            </div>

            {movies.length === 0 && !loading && (
              <div className='catalog-empty'>
                <h3>Không tìm thấy phim nào</h3>
                <p>
                  Trang {page} / {totalPages} • Tổng {totalItems.toLocaleString()} phim
                </p>
                <div className='catalog-empty-actions'>
                  <button type='button' className='catalog-btn-primary' onClick={() => loadMovies(page, keyword)}>
                    Thử lại
                  </button>
                  {keyword && (
                    <button type='button' className='catalog-btn-secondary' onClick={clearSearch}>
                      Xem tất cả phim
                    </button>
                  )}
                  <button type='button' className='catalog-btn-secondary' onClick={() => navigate('/')}>
                    Về trang chủ
                  </button>
                </div>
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

export default SimpleMovies

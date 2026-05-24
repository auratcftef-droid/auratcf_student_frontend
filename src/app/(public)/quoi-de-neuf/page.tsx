"use client"

import { useEffect, useMemo, useState, useRef } from "react"
import Image from "next/image"
import { Heart, MessageSquare, Share2, Send, User, Camera, Smile, MoreHorizontal, Home, Bookmark, Search, Bell, Compass, Film, Verified, X } from "lucide-react"
import dynamic from "next/dynamic"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import { Skeleton } from "@/components/ui/skeleton"
import SiteHeader from "@/components/site-header"
import { useAuth } from "@/contexts/AuthContext"
import apiClient from "@/lib/api-client"
import { getComprehensiveProfilePictureUrl } from "@/lib/utils/profilePicture"
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false })

type Comment = {
  id: string
  author: string
  avatar?: string
  content: string
  createdAt: string
  userId?: string
  likes?: number
}

type Post = {
  id: string
  author: string
  role: "Manager" | "Admin" | "SENIOR_MANAGER" | "JUNIOR_MANAGER" | "ADMIN"
  verified: boolean
  time: string
  title: string
  preview: string
  content?: string
  excerpt?: string
  media?: string
  public: boolean
  likes: number
  comments: number
  shares: number
  avatar?: string
  authorId?: string
  status?: string
  visibility?: string
  level?: string
  targetTier?: string
  createdAt?: string
  updatedAt?: string
  commentsList?: Comment[]
}

export default function QuoiDeNeufPage() {
  const { lang } = useLang()
  const { theme } = useTheme()
  const { user, isAuthenticated } = useAuth()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  
  // Fetch full user profile data including profileImage
  const [userProfile, setUserProfile] = useState<any>(null)
  const [userStatus, setUserStatus] = useState<'ONLINE' | 'OFFLINE' | 'ACTIVE'>('OFFLINE')
  
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!user?.id) return
      
      try {
        const response = await apiClient.get(`/users/profile`).catch(async () => {
          return await apiClient.get(`/users/${user.id}`)
        })
        
        if (response.success && response.data) {
          const responseData = response.data as any
          const profileData = responseData.user || responseData
          setUserProfile(profileData)
          // If user is authenticated, they are ONLINE. Otherwise check database status.
          const userStatusValue = isAuthenticated ? 'ONLINE' : (profileData?.status || user?.status || 'OFFLINE')
          setUserStatus(userStatusValue)
          console.log('✅ User profile fetched:', { 
            id: profileData?.id, 
            hasProfileImage: !!(profileData?.profileImage || profileData?.profilePicture),
            status: userStatusValue,
            profileDataStatus: profileData?.status,
            userStatus: user?.status,
            isAuthenticated
          })
        }
      } catch (error) {
        console.error('Failed to fetch user profile:', error)
        // Fallback: use user from auth context and set status based on authentication
        setUserProfile(user)
        setUserStatus(isAuthenticated ? 'ONLINE' : 'OFFLINE')
      }
    }
    
    if (user?.id) {
      fetchUserProfile()
    } else {
      setUserProfile(null)
      setUserStatus('OFFLINE')
    }
  }, [user?.id, isAuthenticated])

  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreatePost, setShowCreatePost] = useState(false)
  const [newPostContent, setNewPostContent] = useState("")
  const [newPostTitle, setNewPostTitle] = useState("")
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set())
  const [commentText, setCommentText] = useState<Record<string, string>>({})
  const [loadedComments, setLoadedComments] = useState<Record<string, Comment[]>>({})
  const [userLikedPosts, setUserLikedPosts] = useState<Set<string>>(new Set())
  const [userSharedPosts, setUserSharedPosts] = useState<Set<string>>(new Set())
  const [showEmojiPicker, setShowEmojiPicker] = useState<Record<string, boolean>>({})
  const emojiPickerRef = useRef<Record<string, HTMLDivElement | null>>({})
  const [commentModalPost, setCommentModalPost] = useState<Post | null>(null)

  // Search panel state
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 300)
    }
    if (!searchOpen) {
      setSearchQuery('')
      setSearchResults([])
    }
  }, [searchOpen])

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    if (!searchQuery.trim()) {
      setSearchResults([])
      setSearchLoading(false)
      return
    }
    setSearchLoading(true)
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await apiClient.get(`/users/search?q=${encodeURIComponent(searchQuery)}&limit=8`)
        const data = (res as any).data
        const users = data?.users || data?.results || []
        setSearchResults(users)
      } catch {
        setSearchResults([])
      } finally {
        setSearchLoading(false)
      }
    }, 400)
    return () => { if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current) }
  }, [searchQuery])

  // Utility function to normalize image URLs - works in both dev and production
  const normalizeImageUrl = (url: string | null | undefined): string => {
    if (!url) return ''
    if (url.startsWith('http://') || url.startsWith('https://')) return url
    if (url.startsWith('data:')) return url
    
    // Use environment variable for API URL, fallback to localhost for dev
    // Check for production API URL from environment
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL 
      ? process.env.NEXT_PUBLIC_API_URL.replace('/api', '')
      : typeof window !== 'undefined' && window.location.hostname !== 'localhost'
        ? `https://${window.location.hostname}`
        : getSocketUrl()
    
    if (url.startsWith('/uploads')) return `${apiBaseUrl}${url}`
    if (url.startsWith('/')) return `${apiBaseUrl}${url}`
    return `${apiBaseUrl}/uploads/${url}`
  }

  // Get user profile picture
  const getUserProfilePicture = () => {
    if (!userProfile && !user) return ''
    const profileData = userProfile || user
    const profileImage = normalizeImageUrl(profileData?.profileImage || profileData?.profilePicture || '')
    if (profileImage) return profileImage
    return getComprehensiveProfilePictureUrl(profileData?.email || '', '')
  }

  // Get user display name
  const getUserDisplayName = () => {
    if (!userProfile && !user) return 'Utilisateur'
    const profileData = userProfile || user
    const name = `${profileData?.firstName || ''} ${profileData?.lastName || ''}`.trim()
    return name || profileData?.email || 'Utilisateur'
  }

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return lang === 'fr' ? 'À l\'instant' : 'Just now'
    if (diffMins < 60) return lang === 'fr' ? `Il y a ${diffMins}m` : `${diffMins}m ago`
    if (diffHours < 24) return lang === 'fr' ? `Il y a ${diffHours}h` : `${diffHours}h ago`
    if (diffDays < 7) return lang === 'fr' ? `Il y a ${diffDays}j` : `${diffDays}d ago`
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
  }

  // Fetch posts from backend
  useEffect(() => {
    const fetchPosts = async () => {
      console.log('🔄 Fetching posts...')
      try {
        setLoading(true)
        const response = await apiClient.get('/posts', {
          params: {
            page: 1,
            limit: 50,
            sortBy: 'createdAt',
            sortOrder: 'desc'
          }
        })

        if (response.success && response.data) {
          console.log('📡 Posts response:', response.data)
          const backendPosts = (response.data as any[]).map((post: any) => {
            // Normalize author avatar
            const authorAvatar = normalizeImageUrl(post.author?.profileImage || post.author?.profilePicture || '') || getComprehensiveProfilePictureUrl(post.author?.email || '', '')
            
            // Normalize post media - ensure it works in production
            let postMedia = undefined
            if (post.media) {
              if (post.media.startsWith('http://') || post.media.startsWith('https://') || post.media.startsWith('data:')) {
                postMedia = post.media
              } else {
                postMedia = normalizeImageUrl(post.media)
              }
            }
            
            return {
              id: post.id,
              author: `${post.author?.firstName || ''} ${post.author?.lastName || ''}`.trim() || post.author?.email || 'Manager',
              role: (post.author?.role === 'ADMIN' ? 'Admin' : 'Manager') as "Manager" | "Admin" | "SENIOR_MANAGER" | "JUNIOR_MANAGER" | "ADMIN",
              verified: true,
              time: formatTimeAgo(post.createdAt),
              title: post.title,
              preview: post.excerpt || post.content?.substring(0, 200) + '...' || '',
              content: post.content,
              excerpt: post.excerpt,
              media: postMedia,
              public: post.visibility === 'PUBLIC',
              likes: post._count?.likes || 0,
              comments: post._count?.comments || 0,
              shares: post._count?.shares || 0,
              avatar: authorAvatar,
              authorId: post.authorId,
              status: post.status,
              visibility: post.visibility,
              level: post.level,
              targetTier: post.targetTier,
              createdAt: post.createdAt,
              updatedAt: post.updatedAt
            }
          })

          setPosts(backendPosts as Post[])
          console.log('✅ Posts loaded with like counts:', backendPosts.map(p => ({ id: p.id, title: p.title, likes: p.likes })))
        }
      } catch (error) {
        console.error('Error fetching posts:', error)
        setPosts([])
      } finally {
        setLoading(false)
      }
    }

    const fetchUserLikes = async () => {
      if (!isAuthenticated || !user) {
        setUserLikedPosts(new Set<string>())
        return
      }

      try {
        console.log('🔄 Fetching user liked posts...')
        const response = await apiClient.get('/likes/user', {
          params: {
            contentType: 'POST',
            limit: 1000
          }
        })

        if (response.success && response.data) {
          const likedPostIds = new Set<string>()
          const likes = (response.data as any).likes || []
          likes.forEach((like: any) => {
            const postId = like.postId || like.contentId
            if (postId) {
              likedPostIds.add(postId)
            }
          })
          setUserLikedPosts(likedPostIds)
          console.log('✅ User liked posts loaded:', Array.from(likedPostIds))
        }
      } catch (error) {
        console.error('Error fetching user likes:', error)
        setUserLikedPosts(new Set<string>())
      }
    }

    fetchPosts()
    fetchUserLikes()
  }, [isAuthenticated, user, lang])

  // Click outside handler for emoji picker
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.keys(showEmojiPicker).forEach(postId => {
        if (showEmojiPicker[postId] && emojiPickerRef.current[postId]) {
          if (!emojiPickerRef.current[postId]?.contains(event.target as Node)) {
            setShowEmojiPicker({ ...showEmojiPicker, [postId]: false })
          }
        }
      })
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showEmojiPicker])

  const handleCreatePost = async () => {
    if (!newPostTitle.trim() || !newPostContent.trim()) return

    if (!user || !['ADMIN', 'SENIOR_MANAGER', 'JUNIOR_MANAGER'].includes(user.role)) {
      alert(t("Seuls les managers et administrateurs peuvent créer des posts", "Only managers and administrators can create posts"))
      return
    }

    try {
      const response = await apiClient.post('/posts', {
        title: newPostTitle,
        content: newPostContent,
        excerpt: newPostContent.substring(0, 200) + (newPostContent.length > 200 ? '...' : ''),
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        level: 'A1',
        targetTier: 'FREE'
      })

      if (response.success && response.data) {
        const newPost: Post = {
          id: (response.data as any).post.id,
          author: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Manager',
          role: user.role === 'ADMIN' ? 'Admin' : 'Manager',
          verified: true,
          time: lang === 'fr' ? 'À l\'instant' : 'Just now',
          title: newPostTitle,
          preview: newPostContent,
          content: newPostContent,
          media: undefined,
          public: true,
          likes: 0,
          comments: 0,
          shares: 0,
          avatar: getUserProfilePicture(),
          authorId: user.id,
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          createdAt: new Date().toISOString()
        }
        setPosts([newPost, ...posts])
        setNewPostTitle("")
        setNewPostContent("")
        setShowCreatePost(false)
      }
    } catch (error) {
      console.error('Error creating post:', error)
      alert(t("Erreur lors de la création du post", "Error creating post"))
    }
  }

  const handleLike = async (postId: string) => {
    try {
      console.log('🔄 Liking post:', postId)
      const response = await apiClient.post(`/posts/${postId}/like`)
      console.log('📡 Like response:', response)
      
      if ((response as any).success) {
        const { liked, likeCount } = (response as any).data || {}
        console.log('💖 Like data:', { liked, likeCount })
        
        setPosts(posts.map(post =>
          post.id === postId ? { ...post, likes: likeCount } : post
        ))
        
        setUserLikedPosts(prev => {
          const newSet = new Set(prev)
          if (liked) {
            newSet.add(postId)
          } else {
            newSet.delete(postId)
          }
          return newSet
        })
      }
    } catch (error) {
      console.error('❌ Error liking post:', error)
    }
  }

  const handleShare = async (postId: string) => {
    try {
      console.log('🔄 Sharing post:', postId)
      const response = await apiClient.post(`/posts/${postId}/share`)

      if ((response as any).success) {
        const { shared, shareCount } = (response as any).data || {}

        setPosts(posts.map(post =>
          post.id === postId ? { ...post, shares: shareCount } : post
        ))

        setUserSharedPosts(prev => {
          const newSet = new Set(prev)
          if (shared) {
            newSet.add(postId)
          } else {
            newSet.delete(postId)
          }
          return newSet
        })
      }
    } catch (error) {
      console.error('❌ Error sharing post:', error)
    }
  }

  const handleToggleComments = async (postId: string) => {
    const newExpanded = new Set(expandedComments)
    if (newExpanded.has(postId)) {
      newExpanded.delete(postId)
    } else {
      newExpanded.add(postId)
      // Fetch comments if not already loaded
      if (!loadedComments[postId]) {
        try {
          const response = await apiClient.get(`/posts/${postId}/comments`)
          if ((response as any).success) {
            const commentsData = (response as any).data?.comments || (response as any).data || []
            const comments = commentsData.map((comment: any) => {
              const author = comment.author || {}
              const profileImg = normalizeImageUrl(author.profileImage || author.profilePicture || '') || getComprehensiveProfilePictureUrl(author.email || '', '')
              const authorName = `${author.firstName || ''} ${author.lastName || ''}`.trim() || author.email || 'User'
              
              return {
                id: comment.id,
                author: authorName,
                avatar: profileImg,
                content: comment.content,
                createdAt: comment.createdAt,
                userId: author.id,
                likes: comment._count?.likes || 0
              }
            })
            console.log('✅ Loaded comments:', comments)
            setLoadedComments({ ...loadedComments, [postId]: comments })
          }
        } catch (error) {
          console.error('Error fetching comments:', error)
        }
      }
    }
    setExpandedComments(newExpanded)
  }

  const handleAddComment = async (postId: string) => {
    const text = commentText[postId]?.trim()
    if (!text) return

    try {
      const response = await apiClient.post(`/posts/${postId}/comments`, {
        content: text
      })
      if ((response as any).success) {
        setPosts(posts.map(post =>
          post.id === postId ? { ...post, comments: post.comments + 1 } : post
        ))
        const commentData = (response as any).data?.comment || (response as any).data
        const author = commentData?.author || {}
        const profileImg = normalizeImageUrl(author.profileImage || author.profilePicture || '') || getUserProfilePicture()
        const authorName = `${author.firstName || ''} ${author.lastName || ''}`.trim() || author.email || getUserDisplayName()
        
        const newComment: Comment = {
          id: commentData?.id || Date.now().toString(),
          author: authorName,
          avatar: profileImg,
          content: commentData?.content || text,
          createdAt: commentData?.createdAt || new Date().toISOString(),
          userId: author.id || user?.id,
          likes: 0
        }
        setLoadedComments({
          ...loadedComments,
          [postId]: [...(loadedComments[postId] || []), newComment]
        })
        setCommentText({ ...commentText, [postId]: '' })
      }
    } catch (error) {
      console.error('Error adding comment:', error)
    }
  }

  const shown = posts

  const navItems = [
    { icon: Home, label: t('Accueil', 'Home'), href: '/quoi-de-neuf', active: true, action: null },
    { icon: Search, label: t('Rechercher', 'Search'), href: '#', active: false, action: () => setSearchOpen(true) },
    { icon: Compass, label: t('Explorer', 'Explore'), href: '#', active: false, action: null },
    { icon: Film, label: t('Reels', 'Reels'), href: '#', active: false, action: null },
    { icon: Bell, label: t('Notifications', 'Notifications'), href: '#', active: false, action: null },
  ]

  return (
    <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white">
      <SiteHeader />

      <div className="flex min-h-screen pt-16">

        {/* Left Sidebar - Instagram style: icon-only by default, expands on hover */}
        <aside className="group/sidebar hidden lg:flex flex-col justify-center fixed left-0 top-16 bottom-0 w-[72px] hover:w-[240px] border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black px-3 py-6 z-40 transition-[width] duration-300 ease-in-out overflow-hidden">

          <nav className="flex flex-col gap-1 mb-2">
            {navItems.map(({ icon: Icon, label, href, active, action }) => (
              <a
                key={label}
                href={action ? undefined : href}
                onClick={action ? (e) => { e.preventDefault(); action() } : undefined}
                className={`group flex items-center gap-4 px-3 py-2.5 rounded-xl transition-all duration-200 ease-out cursor-pointer
                  ${active
                    ? 'font-bold bg-zinc-100 dark:bg-zinc-900'
                    : 'font-normal hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
              >
                <Icon className="h-6 w-6 flex-shrink-0 text-black dark:text-white transition-transform duration-200 ease-out group-hover:scale-110" strokeWidth={active ? 2.5 : 1.75} />
                <span className="opacity-0 group-hover/sidebar:opacity-100 whitespace-nowrap text-[15px] text-black dark:text-white transition-opacity duration-200">{label}</span>
              </a>
            ))}
          </nav>

          {/* Profile row at bottom - icon only collapsed, label visible when expanded */}
          <a href="/profil" className="group/profile flex items-center gap-4 px-3 py-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-all duration-200 ease-out cursor-pointer">
            <div className="relative flex-shrink-0">
              <div
                className="w-6 h-6 rounded-full bg-cover bg-center bg-no-repeat border border-zinc-200 dark:border-zinc-700 transition-transform duration-200 ease-out group-hover/profile:scale-110"
                style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
              />
              {userStatus === 'ONLINE' && (
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#2ECC71] rounded-full border-2 border-white dark:border-black" />
              )}
            </div>
            <span className="opacity-0 group-hover/sidebar:opacity-100 whitespace-nowrap text-[15px] font-semibold text-black dark:text-white transition-opacity duration-200">{t('Profil', 'Profile')}</span>
          </a>
        </aside>

        {/* Main Feed */}
        <main className="flex-1 lg:ml-[72px] xl:ml-[240px] xl:mr-[340px] flex justify-center py-8 px-4">
          <div className="w-full max-w-[614px]">

            {/* Post Composer - Instagram style */}
            <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 mb-6 bg-white dark:bg-black">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0"
                  style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
                />
                <button
                  onClick={() => setShowCreatePost(true)}
                  className="flex-1 text-left text-base text-zinc-400 dark:text-zinc-500 py-2.5 px-4 rounded-full border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
                >
                  {t("Partagez quelque chose avec la communauté...", "Share something with the community...")}
                </button>
                <button className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
                  <Camera className="h-5 w-5 text-zinc-500" />
                </button>
              </div>
            </div>

            {/* Create Post Modal */}
            {showCreatePost && (
              <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-700">
                    <h3 className="text-base font-semibold text-black dark:text-white">{t("Créer un post", "Create a post")}</h3>
                    <button onClick={() => setShowCreatePost(false)} className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
                      <MoreHorizontal className="h-5 w-5 text-zinc-500" />
                    </button>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0"
                        style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
                      />
                      <span className="font-semibold text-sm text-black dark:text-white">{getUserDisplayName()}</span>
                    </div>
                    <input
                      type="text"
                      placeholder={t("Titre du post", "Post title")}
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      className="w-full text-sm text-black dark:text-white bg-transparent border-b border-zinc-200 dark:border-zinc-700 pb-2 focus:outline-none focus:border-zinc-400 placeholder:text-zinc-400"
                    />
                    <textarea
                      placeholder={t("Quoi de neuf ?", "What's new?")}
                      value={newPostContent}
                      onChange={(e) => setNewPostContent(e.target.value)}
                      className="w-full text-sm text-black dark:text-white bg-transparent focus:outline-none placeholder:text-zinc-400 min-h-[120px] resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-between px-5 py-4 border-t border-zinc-200 dark:border-zinc-700">
                    <div className="flex items-center gap-2">
                      <button className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
                        <Camera className="h-5 w-5 text-zinc-500" />
                      </button>
                      <button className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
                        <Smile className="h-5 w-5 text-zinc-500" />
                      </button>
                    </div>
                    <button
                      onClick={handleCreatePost}
                      disabled={!newPostTitle.trim() || !newPostContent.trim()}
                      className="px-5 py-1.5 rounded-full bg-[#2ECC71] hover:bg-[#27AE60] text-white text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {t("Publier", "Share")}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Posts Feed */}
            <div className="space-y-0 divide-y divide-zinc-100 dark:divide-zinc-800">
              {loading ? (
                <>
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </>
              ) : shown.length === 0 ? (
                <EmptyState />
              ) : (
                shown.map((p) => (
                  <article key={p.id} className="py-8">
                    {/* Post Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-10 h-10 rounded-full bg-cover bg-center bg-no-repeat border border-zinc-200 dark:border-zinc-700"
                          style={{ backgroundImage: `url("${p.avatar || getComprehensiveProfilePictureUrl('', '')}")` }}
                        />
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-[15px] font-semibold text-black dark:text-white leading-none">{p.author}</span>
                            {p.verified && <Verified className="h-3.5 w-3.5 text-[#2ECC71]" />}
                            {p.role && (
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                &nbsp;&bull;&nbsp;{p.role === 'Admin' ? t('Modérateur', 'Moderator') : 'Manager'}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-zinc-400">{p.time}</span>
                        </div>
                      </div>
                      <button className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
                        <MoreHorizontal className="h-5 w-5 text-zinc-500" />
                      </button>
                    </div>

                    {/* Post Media */}
                    {p.media && (
                      <div
                        className="w-full aspect-square bg-cover bg-center bg-no-repeat rounded mb-3 bg-zinc-100 dark:bg-zinc-800"
                        style={{ backgroundImage: `url("${p.media}")` }}
                      />
                    )}

                    {/* Post Actions - Instagram style */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-5">
                        <button
                          onClick={() => handleLike(p.id)}
                          className="group transition-transform active:scale-90"
                        >
                          <Heart className={`h-7 w-7 transition-colors ${
                            userLikedPosts.has(p.id)
                              ? 'text-red-500 fill-red-500'
                              : 'text-black dark:text-white group-hover:text-zinc-500'
                          }`} />
                        </button>
                        <button
                          onClick={() => {
                            setCommentModalPost(p)
                            if (!loadedComments[p.id]) handleToggleComments(p.id)
                          }}
                          className="group"
                        >
                          <MessageSquare className="h-7 w-7 text-black dark:text-white group-hover:text-zinc-500 transition-colors" />
                        </button>
                        <button
                          onClick={() => handleShare(p.id)}
                          className="group"
                        >
                          <Share2 className="h-7 w-7 text-black dark:text-white group-hover:text-zinc-500 transition-colors" />
                        </button>
                      </div>
                      <button>
                        <Bookmark className="h-7 w-7 text-black dark:text-white hover:text-zinc-500 transition-colors" />
                      </button>
                    </div>

                    {/* Like count */}
                    {p.likes > 0 && (
                      <p className="text-[15px] font-semibold text-black dark:text-white mb-1.5">{p.likes.toLocaleString()} {t('j\'aime', 'likes')}</p>
                    )}

                    {/* Post text content */}
                    <div className="text-[15px] text-black dark:text-white leading-snug">
                      <span className="font-semibold mr-1.5">{p.author}</span>
                      {p.title && <span className="text-[#2ECC71] font-semibold mr-1.5">{p.title} </span>}
                      <span className="text-zinc-700 dark:text-zinc-300">{p.preview || p.content}</span>
                    </div>

                    {/* Comments count link - opens modal */}
                    {p.comments > 0 && (
                      <button
                        onClick={() => {
                          setCommentModalPost(p)
                          if (!loadedComments[p.id]) handleToggleComments(p.id)
                        }}
                        className="text-[14px] text-zinc-400 mt-1.5 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors block"
                      >
                        {t(`Voir les ${p.comments} commentaires`, `View all ${p.comments} comments`)}
                      </button>
                    )}

                    {/* Timestamp */}
                    <p className="text-[10px] uppercase text-zinc-400 mt-2 tracking-wider">{p.time}</p>
                  </article>
                ))
              )}
            </div>
          </div>
        </main>

        {/* Right Sidebar - Instagram style */}
        <aside className="hidden xl:flex flex-col fixed right-0 top-16 bottom-0 w-[340px] px-8 pt-14 pb-8 overflow-y-auto">
          {/* Logged-in User */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div
                  className="w-11 h-11 rounded-full bg-cover bg-center bg-no-repeat border border-zinc-200 dark:border-zinc-700"
                  style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
                />
                {userStatus === 'ONLINE' && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#2ECC71] rounded-full border-2 border-white dark:border-black" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-black dark:text-white leading-none">{getUserDisplayName()}</p>
                <p className={`text-xs mt-0.5 ${userStatus === 'ONLINE' ? 'text-[#2ECC71]' : 'text-zinc-400'}`}>
                  {userStatus === 'ONLINE' ? t('En ligne', 'Online') : t('Hors ligne', 'Offline')}
                </p>
              </div>
            </div>
          </div>

          {/* Suggested */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{t("Suggestions", "Suggested")}</span>
            <button className="text-xs font-semibold text-black dark:text-white hover:text-zinc-500 transition-colors">{t("Voir tout", "See all")}</button>
          </div>

          <div className="space-y-4">
            {[
              { name: t("Formateur TCF", "TCF Trainer"), label: t("Suggéré", "Suggested for you") },
              { name: t("Expert TEF", "TEF Expert"), label: t("Suggéré", "Suggested for you") },
              { name: t("Coach DELF", "DELF Coach"), label: t("Suggéré", "Suggested for you") },
            ].map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center">
                    <User className="h-4 w-4 text-zinc-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-black dark:text-white leading-none">{s.name}</p>
                    <p className="text-xs text-zinc-400 mt-0.5">{s.label}</p>
                  </div>
                </div>
                <button className="text-xs font-semibold text-[#2ECC71] hover:text-[#27AE60] transition-colors">{t("Suivre", "Follow")}</button>
              </div>
            ))}
          </div>

          <div className="mt-8 text-[11px] text-zinc-400 leading-relaxed space-y-2">
            <p className="flex flex-wrap gap-x-1">
              <a href="#" className="hover:underline">A propos</a>
              <a href="#" className="hover:underline">Aide</a>
              <a href="#" className="hover:underline">Presse</a>
              <a href="#" className="hover:underline">API</a>
              <a href="#" className="hover:underline">Confidentialite</a>
              <a href="#" className="hover:underline">Conditions</a>
            </p>
            <p>&copy; 2026 AURA CM</p>
          </div>
        </aside>

      {/* Instagram-style Search Panel */}
      <div
        className={`fixed left-0 top-16 bottom-0 z-[60] w-[420px] bg-white dark:bg-[#1a1a1a] border-r border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${
          searchOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="px-6 pt-8 pb-5">
          <h2 className="text-2xl font-bold text-black dark:text-white mb-5">{t('Rechercher', 'Search')}</h2>

          {/* Search Input - Instagram style */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder={t('Rechercher...', 'Search...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-3 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-[15px] text-black dark:text-white placeholder:text-zinc-400 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 bg-zinc-400 dark:bg-zinc-500 rounded-full flex items-center justify-center"
              >
                <X className="h-3 w-3 text-white" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-4">
          {/* Loading skeletons */}
          {searchLoading && (
            <div className="space-y-4 pt-2">
              {[1,2,3,4,5].map((i) => (
                <div key={i} className="flex items-center gap-3 px-2 py-1 animate-pulse">
                  <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-700 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-32 bg-zinc-200 dark:bg-zinc-700 rounded-full" />
                    <div className="h-3 w-48 bg-zinc-100 dark:bg-zinc-800 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Results list */}
          {!searchLoading && searchResults.length > 0 && (
            <div className="space-y-1 pt-2">
              {searchResults.map((u: any, i) => (
                <div
                  key={u.id || i}
                  className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                >
                  <div
                    className="w-11 h-11 rounded-full bg-cover bg-center bg-no-repeat bg-zinc-200 dark:bg-zinc-700 flex-shrink-0 border border-zinc-200 dark:border-zinc-700"
                    style={{ backgroundImage: u.profileImage || u.profilePicture ? `url("${u.profileImage || u.profilePicture}")` : 'none' }}
                  >
                    {!u.profileImage && !u.profilePicture && (
                      <div className="w-full h-full flex items-center justify-center">
                        <User className="h-5 w-5 text-zinc-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-sm font-semibold text-black dark:text-white truncate">
                        {u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : u.username || u.email}
                      </p>
                      {u.verified && <Verified className="h-3.5 w-3.5 text-[#2ECC71] flex-shrink-0" />}
                    </div>
                    <p className="text-xs text-zinc-400 truncate">
                      {u.role === 'JUNIOR_MANAGER' || u.role === 'SENIOR_MANAGER' ? t('Formateur', 'Trainer') : u.role === 'ADMIN' ? t('Admin', 'Admin') : t('Etudiant', 'Student')}
                      {u.followersCount ? ` · ${u.followersCount.toLocaleString()} ${t('abonnés', 'followers')}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!searchLoading && searchQuery.trim() && searchResults.length === 0 && (
            <div className="flex flex-col items-center justify-center pt-16 text-center">
              <div className="w-16 h-16 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
                <Search className="h-7 w-7 text-zinc-400" />
              </div>
              <p className="text-sm font-semibold text-black dark:text-white mb-1">{t('Aucun résultat', 'No results found')}</p>
              <p className="text-xs text-zinc-400">{t(`Aucun résultat pour "${searchQuery}"`, `No results for "${searchQuery}"`)}</p>
            </div>
          )}

          {/* Default: no query */}
          {!searchLoading && !searchQuery.trim() && (
            <div className="pt-4">
              <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider px-2 mb-3">{t('Récent', 'Recent')}</p>
              <p className="text-sm text-zinc-400 px-2">{t('Aucune recherche récente.', 'No recent searches.')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Backdrop when search is open */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setSearchOpen(false)}
        />
      )}

      {/* Instagram-style Comment Modal */}
      {commentModalPost && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85" onClick={() => setCommentModalPost(null)}>
          <div
            className="relative flex w-[1170px] h-[85vh] max-h-[900px] bg-white dark:bg-black overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >

            {/* Left: Post image / content */}
            <div className="w-[55%] flex-shrink-0 bg-black flex items-center justify-center overflow-hidden">
              {commentModalPost.media ? (
                <div
                  className="w-full h-full bg-cover bg-center bg-no-repeat"
                  style={{ backgroundImage: `url("${commentModalPost.media}")` }}
                />
              ) : (
                <div className="flex flex-col items-center justify-center w-full h-full gap-5 px-16">
                  <div
                    className="w-20 h-20 rounded-full bg-cover bg-center bg-no-repeat border-2 border-white/20"
                    style={{ backgroundImage: `url("${commentModalPost.avatar || getComprehensiveProfilePictureUrl('', '')}")` }}
                  />
                  <p className="text-white text-lg font-bold text-center">{commentModalPost.author}</p>
                  {commentModalPost.title && <p className="text-[#2ECC71] text-xl font-bold text-center">{commentModalPost.title}</p>}
                  <p className="text-white/80 text-base text-center leading-relaxed max-w-md">{commentModalPost.preview || commentModalPost.content}</p>
                </div>
              )}
            </div>

            {/* Right: Comments */}
            <div className="flex-1 flex flex-col bg-white dark:bg-black border-l border-zinc-200 dark:border-zinc-800 min-w-[380px]">
              {/* Header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                <div
                  className="w-8 h-8 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0 border border-zinc-200 dark:border-zinc-700"
                  style={{ backgroundImage: `url("${commentModalPost.avatar || getComprehensiveProfilePictureUrl('', '')}")` }}
                />
                <span className="text-sm font-semibold text-black dark:text-white">{commentModalPost.author}</span>
                {commentModalPost.verified && <Verified className="h-3.5 w-3.5 text-[#2ECC71]" />}
                <button
                  onClick={() => setCommentModalPost(null)}
                  className="ml-auto p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors"
                >
                  <X className="h-5 w-5 text-zinc-400" />
                </button>
              </div>

              {/* Caption as first comment */}
              <div className="px-5 py-3">
                <div className="flex gap-3">
                  <div
                    className="w-8 h-8 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0 border border-zinc-200 dark:border-zinc-700"
                    style={{ backgroundImage: `url("${commentModalPost.avatar || getComprehensiveProfilePictureUrl('', '')}")` }}
                  />
                  <div className="flex-1">
                    <p className="text-sm text-black dark:text-white leading-snug">
                      <span className="font-semibold mr-1.5">{commentModalPost.author}</span>
                      {commentModalPost.title && <span className="text-[#2ECC71] font-semibold mr-1.5">{commentModalPost.title} </span>}
                      <span className="text-zinc-700 dark:text-zinc-300">{commentModalPost.preview || commentModalPost.content}</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">{commentModalPost.time}</p>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-zinc-100 dark:border-zinc-800 mx-5" />

              {/* Comments list */}
              <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
                {loadedComments[commentModalPost.id] && loadedComments[commentModalPost.id].length > 0 ? (
                  loadedComments[commentModalPost.id].map((comment) => (
                    <div key={comment.id} className="flex gap-3">
                      <div
                        className="w-8 h-8 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0 bg-zinc-200 dark:bg-zinc-700 border border-zinc-200 dark:border-zinc-700"
                        style={{ backgroundImage: comment.avatar ? `url("${comment.avatar}")` : 'none' }}
                      />
                      <div className="flex-1">
                        <p className="text-sm text-black dark:text-white leading-snug">
                          <span className="font-semibold mr-1.5">{comment.author}</span>
                          <span className="text-zinc-700 dark:text-zinc-300">{comment.content}</span>
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-[11px] text-zinc-400">{formatTimeAgo(comment.createdAt)}</span>
                          {(comment.likes || 0) > 0 && (
                            <span className="text-[11px] text-zinc-400 font-semibold">{comment.likes} {t('j\'aime', 'likes')}</span>
                          )}
                          <button className="text-[11px] text-zinc-400 font-semibold hover:text-zinc-600 transition-colors">{t('Répondre', 'Reply')}</button>
                        </div>
                      </div>
                      <button className="self-start mt-1">
                        <Heart className="h-3.5 w-3.5 text-zinc-300 hover:text-red-500 transition-colors" />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center pt-8">
                    <p className="text-lg font-bold text-black dark:text-white mb-1">{t('Aucun commentaire', 'No comments yet')}</p>
                    <p className="text-sm text-zinc-400">{t('Soyez le premier à commenter.', 'Be the first to comment.')}</p>
                  </div>
                )}
              </div>

              {/* Actions row */}
              <div className="px-5 pt-3 pb-2 border-t border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-4 mb-2">
                  <button onClick={() => handleLike(commentModalPost.id)} className="group transition-transform active:scale-90">
                    <Heart className={`h-6 w-6 transition-colors ${userLikedPosts.has(commentModalPost.id) ? 'text-red-500 fill-red-500' : 'text-black dark:text-white group-hover:text-zinc-500'}`} />
                  </button>
                  <MessageSquare className="h-6 w-6 text-black dark:text-white" />
                  <button onClick={() => handleShare(commentModalPost.id)}>
                    <Share2 className="h-6 w-6 text-black dark:text-white hover:text-zinc-500 transition-colors" />
                  </button>
                  <Bookmark className="h-6 w-6 text-black dark:text-white ml-auto" />
                </div>
                {commentModalPost.likes > 0 && (
                  <p className="text-sm font-semibold text-black dark:text-white mb-1">{commentModalPost.likes.toLocaleString()} {t('j\'aime', 'likes')}</p>
                )}
                <p className="text-[10px] uppercase text-zinc-400 tracking-wider">{commentModalPost.time}</p>
              </div>

              {/* Comment input */}
              <div className="flex items-center gap-3 px-5 py-3 border-t border-zinc-200 dark:border-zinc-800">
                <div
                  className="w-7 h-7 rounded-full bg-cover bg-center bg-no-repeat flex-shrink-0 border border-zinc-200 dark:border-zinc-700"
                  style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
                />
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={t("Ajouter un commentaire...", "Add a comment...")}
                    value={commentText[commentModalPost.id] || ''}
                    onChange={(e) => setCommentText({ ...commentText, [commentModalPost.id]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && commentText[commentModalPost.id]?.trim()) {
                        handleAddComment(commentModalPost.id)
                      }
                    }}
                    className="flex-1 text-sm bg-transparent text-black dark:text-white placeholder:text-zinc-400 focus:outline-none"
                  />
                  <div className="relative">
                    <button
                      onClick={() => setShowEmojiPicker({ ...showEmojiPicker, [commentModalPost.id]: !showEmojiPicker[commentModalPost.id] })}
                      className="text-zinc-400 hover:text-zinc-600 transition-colors"
                    >
                      <Smile className="h-5 w-5" />
                    </button>
                    {showEmojiPicker[commentModalPost.id] && (
                      <div className="absolute bottom-full right-0 mb-2 z-50">
                        <EmojiPicker
                          onEmojiClick={(emojiData) => {
                            setCommentText({ ...commentText, [commentModalPost.id]: (commentText[commentModalPost.id] || '') + emojiData.emoji })
                            setShowEmojiPicker({ ...showEmojiPicker, [commentModalPost.id]: false })
                          }}
                          theme={theme === 'dark' ? 'dark' as any : 'light' as any}
                          width={320}
                          height={400}
                        />
                      </div>
                    )}
                  </div>
                  {commentText[commentModalPost.id]?.trim() && (
                    <button
                      onClick={() => handleAddComment(commentModalPost.id)}
                      className="text-[#2ECC71] text-sm font-semibold hover:text-[#27AE60] transition-colors"
                    >
                      {t("Publier", "Post")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      </div>

      {/* Floating Messages Button - Instagram style with avatars */}
      <div className="fixed bottom-6 right-6 z-50 hidden lg:block">
        <a
          href="/messages"
          className="flex items-center gap-2 bg-white dark:bg-zinc-800 text-black dark:text-white pl-4 pr-2 py-2 rounded-full shadow-lg hover:shadow-xl transition-all text-sm font-semibold border border-zinc-200 dark:border-zinc-700"
        >
          <Send className="h-4 w-4" />
          <span>{t("Messages", "Messages")}</span>
          {/* Overlapping avatars */}
          <div className="flex -space-x-2 ml-1">
            <div
              className="w-7 h-7 rounded-full bg-cover bg-center border-2 border-white dark:border-zinc-800 bg-zinc-300"
              style={{ backgroundImage: `url("${getUserProfilePicture()}")` }}
            />
            <div className="w-7 h-7 rounded-full bg-zinc-400 border-2 border-white dark:border-zinc-800 flex items-center justify-center text-[10px] text-white font-medium">
              +3
            </div>
          </div>
        </a>
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="py-6 border-b border-zinc-100 dark:border-zinc-800">
      <div className="flex items-center gap-2.5 mb-3">
        <Skeleton className="h-8 w-8 rounded-full" />
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="w-full aspect-square rounded-sm mb-3" />
      <div className="flex items-center gap-4 mb-2">
        <Skeleton className="h-6 w-6 rounded" />
        <Skeleton className="h-6 w-6 rounded" />
        <Skeleton className="h-6 w-6 rounded" />
      </div>
      <Skeleton className="h-3.5 w-20 mb-2" />
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-3/4 mt-1.5" />
    </div>
  )
}

function EmptyState() {
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  
  return (
    <div className="text-center py-12">
      <div className="mx-auto w-24 h-24 rounded-full bg-muted flex items-center justify-center mb-4">
        <MessageSquare className="h-12 w-12 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        {t("Aucun post pour le moment", "No posts yet")}
      </h3>
      <p className="text-muted-foreground max-w-sm mx-auto">
        {t(
          "Soyez le premier à partager quelque chose avec la communauté !",
          "Be the first to share something with the community!"
        )}
      </p>
    </div>
  )
}